// modules/onboarding/setup.js
// Provider selection, API key input, welcome screen.
// Emits: 'setup-complete' when key is saved.
// Exports: FigPal.setup = { init, showSetupPrompt, showWelcomeMessage, showQuickStartButtons }
(function () {
    'use strict';

    const FP = window.FigPal;

    // Defensive: Ensure utils exist even if module failed to load
    FP.utils = FP.utils || {};
    if (!FP.utils.escapeHTML) {
        console.warn('FigPal: FP.utils.escapeHTML missing, using fallback.');
        FP.utils.escapeHTML = (str) => {
            if (!str) return '';
            return String(str)
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;")
                .replace(/"/g, "&quot;")
                .replace(/'/g, "&#039;");
        };
    }

    const ICONS = {
        edit: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`,
        delete: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6"/></svg>`,
        check: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>`
    };

    // ─── Provider Options ────────────────────────────────────────────────
    function getProviderOptions() {
        if (!FP.ai || !FP.ai.PROVIDERS) {
            console.error('FigPal Setup: FP.ai or PROVIDERS missing', FP.ai);
            return [{ value: 'error', label: 'Error: Module Loading...' }];
        }
        const PROVIDERS = FP.ai.PROVIDERS;
        return Object.keys(PROVIDERS).map(key => ({
            value: key,
            label: PROVIDERS[key].name || key,
        }));
    }

    // ─── Setup Prompt ────────────────────────────────────────────────────
    function showSetupPrompt() {
        const providers = getProviderOptions();
        const providerOptionsHtml = providers
            .map(p => `<option value="${p.value}" ${p.value === (FP.state.provider || 'gemini') ? 'selected' : ''}>${p.label}</option>`)
            .join('');

        const setupContent = `
            <div class="figpal-setup">
                <style>
                    .figpal-setup { font-family: Inter, sans-serif; color: #1e1e1e; }
                    .figpal-setup h3 { margin: 0 0 4px; font-size: 14px; font-weight: 600; color: #0D99FF; display: flex; align-items: center; gap: 6px; }
                    .figpal-setup p { margin: 0 0 12px; font-size: 11px; color: #666; line-height: 1.3; }
                    
                    .figpal-setup-select, .figpal-setup-input { 
                        width: 100%; height: 28px; 
                        background: #fff; border: 1px solid #e5e5e5; 
                        border-radius: 4px; color: #1e1e1e; padding: 0 8px; 
                        font-size: 11px; margin-top: 2px;
                        transition: border-color 0.2s, box-shadow 0.2s;
                    }
                    .figpal-setup-select:focus, .figpal-setup-input:focus { 
                        border-color: #0D99FF; box-shadow: 0 0 0 1px #0D99FF; outline: none; 
                    }
                    
                    .figpal-setup label { 
                        font-size: 10px; font-weight: 600; text-transform: uppercase; 
                        letter-spacing: 0.05em; color: #888; 
                    }
                    
                    .figpal-setup-btn {
                        width: 100%; height: 28px; background: #0D99FF; border: none; border-radius: 4px; 
                        color: #fff; font-size: 11px; font-weight: 500; cursor: pointer; margin-top: 8px;
                        transition: background 0.2s;
                    }
                    .figpal-setup-btn:hover { background: #007be5; }
                    .figpal-setup-btn:disabled { opacity: 0.6; cursor: not-allowed; }
                    
                    .figpal-key-list { margin-top: 12px; border-top: 1px solid #f0f0f0; padding-top: 8px; }
                    
                    .figpal-setup-add-section { 
                        margin-top: 12px; background: #f9f9f9; padding: 10px; border-radius: 6px; border: 1px solid #eee; 
                    }

                    @media (prefers-color-scheme: dark) {
                        .figpal-setup { color: #fff; }
                        .figpal-setup p { color: #aaa; }
                        .figpal-setup-select, .figpal-setup-input { background: #2c2c2c; border-color: #444; color: #fff; }
                        .figpal-setup-add-section { background: #2c2c2c; border-color: #333; }
                        .figpal-key-list { border-color: #333; }
                    }
                </style>
                
                <h3>👋 API Connection</h3>
                <p>Connect your API keys. Keys work for all models.</p>

                <div style="margin-bottom: 8px;">
                    <label>Provider</label>
                    <select id="figpal-setup-provider" class="figpal-setup-select">
                        ${providerOptionsHtml}
                    </select>
                </div>

                <div style="margin-bottom: 8px;">
                    <label>Preferred Model</label>
                    <select id="figpal-setup-model" class="figpal-setup-select">
                        <!-- Populated dynamically -->
                    </select>
                </div>

                <div class="figpal-key-list">
                    <!-- Keys will be injected here -->
                </div>

                <div class="figpal-setup-add-section">
                    <label>Add New Key</label>
                    <div style="display:flex; flex-direction:column; gap:6px;">
                        <input type="password" id="figpal-setup-key" placeholder="Paste API key" class="figpal-setup-input" />
                        <div style="display:flex; gap:6px;">
                            <input type="text" id="figpal-setup-alias" placeholder="Alias (Optional)" class="figpal-setup-input" style="flex:1;" />
                            <button id="figpal-setup-save" class="figpal-setup-btn" style="width: auto; padding: 0 12px; margin-top: 2px;">Add</button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        const { msgDiv } = FP.chat.addMessage('', 'bot', false, true);
        if (!msgDiv) return;

        msgDiv.innerHTML = setupContent;

        const PROVIDERS = FP.ai.PROVIDERS;

        (function () {
            const providerSelect = msgDiv.querySelector('#figpal-setup-provider');
            const keyInput = msgDiv.querySelector('#figpal-setup-key');
            const aliasInput = msgDiv.querySelector('#figpal-setup-alias');
            const saveBtn = msgDiv.querySelector('#figpal-setup-save');
            const modelSelect = msgDiv.querySelector('#figpal-setup-model');

            if (providerSelect && keyInput && aliasInput && saveBtn) {
                function updateModels() {
                    const p = providerSelect.value.toLowerCase();
                    const cfg = PROVIDERS[p];
                    if (cfg && modelSelect) {
                        const current = FP.state.selectedModel || cfg.models[0];
                        modelSelect.innerHTML = cfg.models.map(m =>
                            `<option value="${m}" ${m === current ? 'selected' : ''}>${m}</option>`
                        ).join('');
                    }
                }

                updateModels();
                providerSelect.addEventListener('change', updateModels);

                if (modelSelect) {
                    modelSelect.addEventListener('change', () => {
                        FP.state.selectedModel = modelSelect.value;
                        chrome.storage.sync.set({ selectedModel: modelSelect.value });
                        chrome.storage.local.set({ selectedModel: modelSelect.value });
                    });
                }

                [keyInput, aliasInput].forEach(el => {
                    if (!el) return;
                    el.addEventListener('keydown', (e) => e.stopPropagation());
                    el.addEventListener('paste', (e) => e.stopPropagation());
                    el.addEventListener('contextmenu', (e) => e.stopPropagation());
                });

                renderKeys(msgDiv, providerSelect.value);
                providerSelect.addEventListener('change', () => renderKeys(msgDiv, providerSelect.value));

                saveBtn.addEventListener('click', async () => {
                    const provider = providerSelect.value;
                    const key = keyInput.value.trim();
                    const alias = aliasInput.value.trim() || `Key ${Date.now().toString().slice(-4)}`;

                    if (!key) {
                        keyInput.style.borderColor = '#ff4444';
                        setTimeout(() => keyInput.style.borderColor = '', 2000);
                        return;
                    }

                    saveBtn.disabled = true;
                    saveBtn.textContent = 'Saving...';

                    try {
                        const data = await chrome.storage.sync.get('apiKeys');
                        const keys = data.apiKeys || [];

                        if (keys.find(k => k.key === key && k.provider === provider)) {
                            alert('This key already exists for this provider.');
                            saveBtn.disabled = false;
                            saveBtn.textContent = 'Add';
                            return;
                        }

                        keys.push({ key, provider, alias, addedAt: Date.now() });
                        await chrome.storage.sync.set({ apiKeys: keys });

                        keyInput.value = '';
                        aliasInput.value = '';
                        renderKeys(msgDiv, provider);

                        if (keys.filter(k => k.provider === provider).length === 1) {
                            FP.emit('setup-complete', { provider });
                            showWelcomeMessage();
                        }
                    } catch (err) {
                        console.error('Failed to add key:', err);
                        alert('Error saving key.');
                    } finally {
                        saveBtn.textContent = 'Add';
                        saveBtn.disabled = false;
                    }
                });
            }
        })();
    }

    function renderKeys(container, provider) {
        const keyList = container.querySelector('.figpal-key-list');
        if (!keyList) return;

        chrome.storage.sync.get('apiKeys', (data) => {
            const allKeys = data.apiKeys || [];
            const grouped = {};
            allKeys.forEach(k => {
                const p = (k.provider || '').toLowerCase();
                if (!p) return;
                if (!grouped[p]) grouped[p] = [];
                grouped[p].push(k.key);
            });
            FP.state.apiKeys = grouped;

            const targetProv = (provider || '').toLowerCase();
            let keys = allKeys.filter(k => (k.provider || '').toLowerCase() === targetProv);

            if (keys.length === 0) {
                keyList.innerHTML = '<p style="font-size:10px; color:#999; text-align:center; margin:10px 0;">No keys saved for this provider.</p>';
                return;
            }

            keyList.innerHTML = keys.map(k => `
                <div class="figpal-key-item" style="display:flex; align-items:center; justify-content:space-between; background:#fff; border:1px solid #eee; border-radius:4px; padding:6px 8px; margin-bottom:4px;">
                    <div style="flex:1; overflow:hidden;">
                        <div style="font-size:11px; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${k.alias}</div>
                        <div style="font-size:9px; color:#888;">****${k.key.slice(-4)}</div>
                    </div>
                    <button class="figpal-key-delete" data-key="${k.key}" style="background:none; border:none; color:#ff4444; cursor:pointer; padding:4px;">
                        ${ICONS.delete}
                    </button>
                </div>
            `).join('');

            keyList.querySelectorAll('.figpal-key-delete').forEach(btn => {
                btn.addEventListener('click', async () => {
                    const keyToDelete = btn.dataset.key;
                    if (!confirm('Remove this API key?')) return;

                    const res = await chrome.storage.sync.get('apiKeys');
                    const updated = (res.apiKeys || []).filter(k => k.key !== keyToDelete);
                    await chrome.storage.sync.set({ apiKeys: updated });
                    renderKeys(container, provider);
                });
            });
        });
    }

    function showWelcomeMessage() {
        const { msgDiv } = FP.chat.addMessage('', 'bot', false, true);
        if (!msgDiv) return;
        msgDiv.innerHTML = `
            <div class="figpal-setup">
                <h3>✨ Ready to go!</h3>
                <p>Your API key is connected. How can I help you with Figma today?</p>
            </div>
        `;
    }

    function showQuickStartButtons() {
        const { msgDiv } = FP.chat.addMessage('', 'bot', false, true);
        if (!msgDiv) return;
        msgDiv.innerHTML = `
            <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:8px;">
                <button class="figpal-quick-btn" onclick="FigPal.chat.send('/audit')">Audit Props</button>
                <button class="figpal-quick-btn" onclick="FigPal.chat.send('/explain')">Explain Selection</button>
                <button class="figpal-quick-btn" onclick="FigPal.chat.send('/help')">Show Commands</button>
            </div>
        `;
    }

    function init() {
        chrome.storage.sync.get(['apiKeys', 'provider', 'selectedModel'], async (syncRes) => {
            const rawKeys = syncRes.apiKeys || [];
            const grouped = {};
            rawKeys.forEach(k => {
                const p = (k.provider || '').toLowerCase();
                if (!p) return;
                if (!grouped[p]) grouped[p] = [];
                grouped[p].push(k.key);
            });

            FP.state.apiKeys = grouped;
            FP.state.provider = syncRes.provider || 'gemini';
            FP.state.selectedModel = syncRes.selectedModel;

            FP.emit('setup-complete', { provider: FP.state.provider });
            if (rawKeys.length > 0) showWelcomeMessage();
            else showSetupPrompt();
        });

        FP.on('plugin-status', (status) => {
            if (status.connected) {
                const content = FP.state.elements.chatBubble?.querySelector('.figpal-chat-content');
                if (content && content.children.length <= 1) showQuickStartButtons();
            }
        });
    }

    FP.setup = { init, showSetupPrompt, showWelcomeMessage, showQuickStartButtons };
})();
