import { GoogleGenerativeAI } from 'https://esm.sh/@google/generative-ai?target=deno'

// CORS Headers for Extension/Figma access
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-provider, x-api-key',
}

const GUARDIAN_SYSTEM_PROMPT = `You are an expert AI assistant embedded inside Figma.
You have access to tools that can control the user's local Figma canvas.
If the user asks you to modify the design, use the provided tools to execute those changes.

TOOLS AVAILABLE:
- change_fill_color: Changes the fill of the selection (hex).
- rename_layer: Renames the selected layer.
- figma_execute: Executes arbitrary Figma Plugin code (Power Tool).
`;

const TOOLS = [
  {
    name: "change_fill_color",
    description: "Change the fill color of the selected node.",
    parameters: {
      type: "OBJECT",
      properties: {
        hex: { type: "STRING", description: "The hex color code (e.g. #FF0000)" },
      },
      required: ["hex"],
    },
  },
  {
    name: "rename_layer",
    description: "Rename the currently selected layer.",
    parameters: {
      type: "OBJECT",
      properties: {
        name: { type: "STRING", description: "The new name for the layer" },
      },
      required: ["name"],
    },
  },
  {
    name: "figma_execute",
    description: "Execute arbitrary JavaScript using the Figma Plugin API.",
    parameters: {
      type: "OBJECT",
      properties: {
        code: { type: "STRING", description: "The JavaScript code to execute against the figma object." },
      },
      required: ["code"],
    },
  },
];

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { messages } = await req.json()
    const apiKey = req.headers.get('x-api-key') || Deno.env.get('GEMINI_API_KEY')

    if (!apiKey) {
      throw new Error(`Missing API Key`);
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ 
        model: "gemini-1.5-flash",
        systemInstruction: GUARDIAN_SYSTEM_PROMPT,
        tools: [{ functionDeclarations: TOOLS }]
    });

    const chat = model.startChat({
      history: messages.slice(0, -1).map((m: any) => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: m.content || ' ' }],
      })),
    });

    const lastMessage = messages[messages.length - 1].content || ' ';
    const result = await chat.sendMessageStream(lastMessage);

    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();
        try {
          for await (const chunk of result.stream) {
            // 1. Check for Text (using candidates for better reliability)
            const textPart = chunk.candidates?.[0]?.content?.parts?.find((p: any) => p.text)?.text;
            if (textPart) {
              const part = `0:${JSON.stringify(textPart)}\n`;
              controller.enqueue(encoder.encode(part));
            }
            
            // 2. Check for Tool Calls
            const calls = chunk.functionCalls();
            if (calls && calls.length > 0) {
              for (const call of calls) {
                const toolCallId = `call_${Math.random().toString(36).substring(7)}`;
                const toolPart = `9:${JSON.stringify({
                  toolCallId,
                  toolName: call.name,
                  args: call.args
                })}\n`;
                controller.enqueue(encoder.encode(toolPart));
              }
            }
          }
          controller.close();
        } catch (e) {
          console.error('Stream Error:', e);
          controller.error(e);
        }
      },
    });

    return new Response(stream, {
      headers: { ...corsHeaders, 'Content-Type': 'text/plain; charset=utf-8' },
    });

  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return new Response(JSON.stringify({ error: msg }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500,
    })
  }
})
