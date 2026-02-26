import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { useState, useRef, useEffect, useMemo } from 'react';
import type { FormEvent } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkBreaks from 'remark-breaks';

export default function App() {
  const [isFigmaConnected, setIsFigmaConnected] = useState(false);
  const [, setSelectedNodeId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [credentials, setCredentials] = useState<{ provider: string, apiKey: string } | null>(() => {
    const saved = localStorage.getItem('figpal-credentials');
    return saved ? JSON.parse(saved) : null;
  });
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [tempApiKey, setTempApiKey] = useState(credentials?.apiKey || "");

  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "https://fejgblxeljutgzmpeans.supabase.co/functions/v1/chat",
        headers: () => ({
          'x-provider': credentials?.provider || 'gemini',
          'x-api-key': credentials?.apiKey || ''
        }),
        body: () => ({ modelContext: 'figma-plugin' }),
      }),
    [credentials]
  );

  const { messages, append, isLoading, error, setMessages } = useChat({ transport });

  // Listen to messages from the Chrome Extension (plugin-bridge.js)
  useEffect(() => {
    const handleExtensionMessage = (event: MessageEvent) => {
      const msg = event.data;
      if (!msg || msg.source !== 'figpal-extension') return;

      if (msg.type === 'plugin-ready' || msg.type === 'plugin-status') {
        setIsFigmaConnected(msg.data?.connected ?? true);
      }

      if (msg.type === 'selection-changed') {
        const nodes = msg.data?.nodes;
        if (Array.isArray(nodes) && nodes.length > 0) {
          setSelectedNodeId(nodes[0].id);
        } else {
          setSelectedNodeId(null);
        }
      }

      if (msg.type === 'tool-result') {
        const { toolCallId, result, error: toolErr } = msg.data;
        console.log('Tool Result Received from Extension:', toolCallId, result, toolErr);
      }

      if (msg.type === 'set-credentials') {
        const newCreds = { provider: msg.data.provider, apiKey: msg.data.apiKey };
        setCredentials(newCreds);
        localStorage.setItem('figpal-credentials', JSON.stringify(newCreds));
      }
    };

    window.addEventListener('message', handleExtensionMessage);
    window.parent.postMessage({ source: 'figpal-iframe', type: 'ui-ready' }, '*');

    return () => window.removeEventListener('message', handleExtensionMessage);
  }, []);

  // Monitor tools dynamically from messages
  useEffect(() => {
    const lastMessage = messages[messages.length - 1];
    if (lastMessage && lastMessage.role === 'assistant' && lastMessage.toolInvocations) {
      lastMessage.toolInvocations.forEach((toolCall: any) => {
        if (toolCall.state === 'call') {
          console.log('Figma UI intercepting ToolCall, sending to Extension:', toolCall);
          window.parent.postMessage({
            source: 'figpal-iframe',
            type: 'execute-tool',
            data: {
              toolName: toolCall.toolName,
              args: toolCall.args,
              toolCallId: toolCall.toolCallId
            }
          }, '*');
        }
      })
    }
  }, [messages]);

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
    }
  }, [messages]);

  const onFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;
    append({ role: 'user', content: input });
    setInput("");
  };

  const saveSettings = (e: FormEvent) => {
    e.preventDefault();
    const newCreds = { provider: 'gemini', apiKey: tempApiKey };
    setCredentials(newCreds);
    localStorage.setItem('figpal-credentials', JSON.stringify(newCreds));
    setIsSettingsOpen(false);

    // Notify extension to keep in sync
    window.parent.postMessage({
      source: 'figpal-iframe',
      type: 'set-credentials',
      data: newCreds
    }, '*');
  };

  // ─── Setup Screen ──────────────────────────────────────────────────
  if (!credentials?.apiKey && !isSettingsOpen) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-[#0a0a0a] text-white p-8">
        <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center mb-6 shadow-2xl shadow-blue-600/20">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        </div>
        <h1 className="text-xl font-bold mb-2">Welcome to Figpals</h1>
        <p className="text-sm text-white/40 text-center mb-8">Connect your Gemini API Key to start designing with AI.</p>

        <form onSubmit={saveSettings} className="w-full space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-white/60 ml-1">Gemini API Key</label>
            <input
              type="password"
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-blue-500/50 transition-all"
              placeholder="paste your key here..."
              value={tempApiKey}
              onChange={(e) => setTempApiKey(e.target.value)}
              autoFocus
            />
          </div>
          <button
            type="submit"
            disabled={!tempApiKey.trim()}
            className="w-full py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:hover:bg-blue-600 rounded-xl text-sm font-semibold transition-all shadow-lg shadow-blue-600/20"
          >
            Get Started
          </button>
          <p className="text-[10px] text-white/20 text-center">
            Your key is stored locally in your browser.
          </p>
        </form>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-[#0a0a0a] text-white overflow-hidden">
      <header className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-white/5 backdrop-blur-md z-10">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 bg-blue-600 rounded-lg flex items-center justify-center">
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <h1 className="text-sm font-semibold tracking-tight">Figpals AI</h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="text-white/40 hover:text-white transition-colors"
            title="Settings"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </button>
          <div
            className={`w-2 h-2 rounded-full ${isFigmaConnected ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.5)]' : 'bg-red-400'}`}
            title={isFigmaConnected ? 'Connected to Figma' : 'Disconnected'}
          />
        </div>
      </header>

      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto px-4 py-6 space-y-6 scrollbar-hide">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center space-y-4 py-12">
            <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-2">
              <svg className="w-8 h-8 text-white/20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-medium text-white/80">I'm ready to help.</p>
              <p className="text-xs text-white/40 max-w-[200px] mx-auto mt-1">Try: "Change the background color to white" or "Rename this layer".</p>
            </div>
          </div>
        )}

        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start animation-slide-in'}`}>
            <div
              className={`max-w-[85%] rounded-[18px] px-4 py-3 text-[13px] shadow-sm ${m.role === 'user'
                ? 'bg-blue-600 text-white rounded-tr-none'
                : 'bg-white/10 text-white/90 rounded-tl-none border border-white/5 font-sans leading-relaxed'
                }`}
            >
              <div className="prose prose-invert prose-sm max-w-none">
                <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]}>
                  {m.content}
                </ReactMarkdown>
              </div>

              {/* Tool Invocations */}
              {m.toolInvocations && m.toolInvocations.map((toolCall: any, index: number) => {
                const { toolName, state } = toolCall;
                if (state === 'call') {
                  return (
                    <div key={index} className="mt-3 flex items-center gap-2 text-[11px] font-medium text-amber-200/80 bg-amber-500/10 px-2 py-1.5 rounded-lg border border-amber-500/20">
                      <div className="w-3 h-3 border-2 border-amber-500/30 border-t-amber-500 rounded-full animate-spin" />
                      Executing {toolName}...
                    </div>
                  );
                }
                return (
                  <div key={index} className="mt-3 flex items-center gap-2 text-[11px] font-medium text-emerald-400/80 bg-emerald-500/10 px-2 py-1.5 rounded-lg border border-emerald-500/20">
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                    {toolName} done.
                  </div>
                )
              })}
            </div>
          </div>
        ))}
        {isLoading && messages[messages.length - 1]?.role !== 'assistant' && (
          <div className="flex justify-start">
            <div className="bg-white/10 rounded-[18px] rounded-tl-none px-4 py-3 border border-white/5">
              <div className="flex gap-1">
                <div className="w-1.5 h-1.5 bg-white/20 rounded-full animate-bounce [animation-delay:-0.3s]" />
                <div className="w-1.5 h-1.5 bg-white/20 rounded-full animate-bounce [animation-delay:-0.15s]" />
                <div className="w-1.5 h-1.5 bg-white/20 rounded-full animate-bounce" />
              </div>
            </div>
          </div>
        )}
        {error && (
          <div className="px-4 py-3 bg-red-500/10 border border-red-500/20 rounded-xl flex flex-col gap-1 items-center animate-shake">
            <p className="text-xs font-bold text-red-500 tracking-tight uppercase">Connection Error</p>
            <p className="text-[11px] text-red-400/80 text-center leading-tight">
              {error.message || 'The server returned an invalid response.'}
            </p>
            <button
              onClick={() => setMessages([])}
              className="mt-2 text-[10px] font-bold text-white/40 hover:text-white uppercase tracking-widest border border-white/10 px-2 py-1 rounded"
            >
              Clear Chat
            </button>
          </div>
        )}
      </div>

      <form onSubmit={onFormSubmit} className="p-4 bg-[#0a0a0a]/80 backdrop-blur-xl border-t border-white/10 sticky bottom-0">
        <div className="flex gap-2">
          <input
            type="text"
            className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder:text-white/20 focus:outline-none focus:border-blue-500/50 transition-all shadow-inner"
            placeholder="Ask anything..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isLoading}
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="w-11 h-11 bg-blue-600 hover:bg-blue-500 disabled:opacity-30 disabled:hover:bg-blue-600 rounded-xl flex items-center justify-center transition-all shadow-lg shadow-blue-600/20"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M14 5l7 7m0 0l-7 7m7-7H3" />
            </svg>
          </button>
        </div>
      </form>

      {/* ─── Settings Modal ────────────────────────────────────────────── */}
      {isSettingsOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-6">
          <div className="bg-[#141414] border border-white/10 rounded-2xl w-full max-w-xs p-6 shadow-2xl animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-sm font-bold">Settings</h2>
              <button onClick={() => setIsSettingsOpen(false)} className="text-white/40 hover:text-white">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={saveSettings} className="space-y-6">
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-white/40 uppercase tracking-wider ml-1">Gemini API Key</label>
                <input
                  type="password"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-blue-500/50 transition-all font-mono"
                  placeholder="enter key..."
                  value={tempApiKey}
                  onChange={(e) => setTempApiKey(e.target.value)}
                />
              </div>

              <div className="flex flex-col gap-2 pt-2">
                <button
                  type="submit"
                  className="w-full py-3 bg-blue-600 hover:bg-blue-500 rounded-xl text-sm font-semibold transition-all shadow-lg shadow-blue-600/20"
                >
                  Save Changes
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMessages([]);
                    setIsSettingsOpen(false);
                  }}
                  className="w-full py-3 bg-white/5 hover:bg-white/10 rounded-xl text-sm font-medium text-white/60 transition-all"
                >
                  Clear Chat History
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}