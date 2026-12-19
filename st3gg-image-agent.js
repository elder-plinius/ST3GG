/* Shared by Agent / Conceal and PolyPolyGlotZipNest. Prompts only; no archive inspection. */
(function () {
    'use strict';
    const endpoint = 'https://openrouter.ai/api/v1', active = new Set();
    const keyInput = document.getElementById('aiagent-api-key');
    const legacyKey = 'openrouter_api_key';
    const sessionKey = 'st3gg_openrouter_session';
    const oldRevisionKey = 'st3gg_openrouter_revision';
    const browserKey = 'st3gg_openrouter_browser';
    const changeEvent = 'st3gg-openrouter-key-change';
    const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(changeEvent) : null;

    function readBrowser() {
        try {
            const saved = JSON.parse(localStorage.getItem(browserKey));
            if (typeof saved?.revision === 'string' && typeof saved.key === 'string') return { ...saved, remembered: true };
            return { revision: localStorage.getItem(oldRevisionKey) || '', key: '', remembered: false };
        } catch { return null; }
    }
    function remove(storage, key) {
        try { globalThis[storage].removeItem(key); } catch { /* Storage may be disabled. */ }
    }
    remove('localStorage', legacyKey);
    remove('sessionStorage', legacyKey);
    let shared = readBrowser(), revision = shared?.revision || '', savedKey = shared?.key || '';
    try {
        const saved = JSON.parse(sessionStorage.getItem(sessionKey));
        // Keep a verified session from an earlier version in its original tab.
        if (shared?.revision && !shared.remembered && saved?.revision === revision && typeof saved.key === 'string') savedKey = saved.key;
        else sessionStorage.removeItem(sessionKey);
    } catch { /* Reconnect when the previous session cannot be verified. */ }
    keyInput.value = savedKey;

    function applyCredential(next, key, remote) {
        revision = next;
        keyInput.value = savedKey = key;
        remove('sessionStorage', sessionKey);
        for (const controller of active) controller.abort();
        document.dispatchEvent(new CustomEvent(changeEvent, { detail: { remote } }));
    }
    function credentialRevision() {
        const latest = readBrowser();
        if (latest && (latest.revision !== shared?.revision || latest.remembered !== shared?.remembered || latest.key !== shared?.key)) {
            shared = latest;
            applyCredential(latest.revision, latest.key, true);
        }
        return revision;
    }
    function setKey(key) {
        credentialRevision();
        if (key && key === shared?.key) { keyInput.value = key; return; }
        const next = Array.from(crypto.getRandomValues(new Uint32Array(4)), value => value.toString(16)).join('-');
        // A single record is authoritative, including an empty key after Disconnect.
        try {
            localStorage.setItem(browserKey, JSON.stringify({ revision: next, key }));
            remove('localStorage', oldRevisionKey);
        } catch {
            remove('localStorage', browserKey);
            remove('localStorage', oldRevisionKey);
        }
        shared = readBrowser();
        if (shared?.remembered) applyCredential(shared.revision, shared.key, shared.revision !== next);
        else applyCredential(next, key, false);
        channel?.postMessage(next);
    }
    window.addEventListener('storage', event => {
        if (event.key === legacyKey) remove('localStorage', legacyKey);
        if (event.key === browserKey || event.key === oldRevisionKey || event.key === null) credentialRevision();
    });
    window.addEventListener('pageshow', credentialRevision);
    channel?.addEventListener('message', event => {
        if (readBrowser()?.remembered) credentialRevision();
        else if (typeof event.data === 'string' && event.data !== revision) applyCredential(event.data, '', true);
    });
    keyInput.addEventListener('change', () => {
        credentialRevision();
        const key = keyInput.value.trim();
        if (key !== savedKey) setKey(key);
    });
    function settings() {
        credentialRevision();
        return { apiKey: keyInput.value.trim(), model: document.getElementById('aiagent-image-model').value.trim() };
    }
    function configure({ apiKey, model }) {
        if (model !== undefined) document.getElementById('aiagent-image-model').value = model;
        if (apiKey !== undefined) setKey(apiKey.trim());
    }
    async function modelCatalog(path, signal, key) {
        const response = await fetch(`${endpoint}/${path}`, { signal, headers: key ? { Authorization: `Bearer ${key}` } : {} });
        if (!response.ok) throw new Error(`Model discovery failed (${response.status}). You can enter a model ID directly.`);
        const { data } = await response.json();
        if (!Array.isArray(data)) throw new Error('OpenRouter returned an invalid model catalog.');
        return data.filter(model => typeof model?.id === 'string' && model.id);
    }
    async function models(signal, kind = 'image') {
        const key = kind === 'analysis' ? '' : settings().apiKey;
        if (kind === 'image') {
            // The Image API decides eligibility. OpenRouter publishes token prices in a separate catalog.
            const [images, pricedImages] = await Promise.all([
                modelCatalog('images/models', signal, key),
                modelCatalog('models?output_modalities=image', signal).catch(() => [])
            ]);
            signal?.throwIfAborted();
            const prices = new Map(pricedImages.map(model => [model.id, model.pricing]));
            return images.filter(model => model.architecture?.output_modalities?.includes('image')).map(model => ({
                ...model, pricing: { ...prices.get(model.id), ...model.pricing }
            }));
        }
        const catalog = await modelCatalog('models', signal, key);
        if (kind === 'planning') {
            return catalog.filter(model => model.architecture?.input_modalities?.includes('image') &&
                model.architecture?.output_modalities?.includes('text'));
        }
        return catalog.filter(model => (model.architecture?.output_modalities || ['text']).includes('text'));
    }
    async function generate({ prompt, model, signal, resolution, aspectRatio, size, references = [] }) {
        const configured = settings(), apiKey = configured.apiKey, revision = credentialRevision();
        model = model || configured.model;
        if (!apiKey) throw new Error('Enter your OpenRouter API key in Agent settings before generating images.');
        if (!model) throw new Error('Select an image model in Agent settings.');
        if (!prompt?.trim()) throw new Error('Describe the carrier image to generate.');
        const controller = new AbortController(), abort = () => controller.abort();
        if (signal?.aborted) controller.abort(); else signal?.addEventListener('abort', abort, { once: true });
        active.add(controller);
        try {
            const body = { model, prompt: prompt.trim() };
            if (resolution) body.resolution = resolution;
            if (aspectRatio) body.aspect_ratio = aspectRatio;
            if (size) body.size = size;
            if (references.length) body.input_references = references.map(url => ({ type: 'image_url', image_url: { url } }));
            const response = await fetch(`${endpoint}/images`, {
                method: 'POST', signal: controller.signal,
                headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'X-Title': 'ST3GG Image Agent' },
                body: JSON.stringify(body)
            });
            if (!response.ok) {
                let message = `Image model request failed (${response.status}).`;
                try { const error = await response.json(); message = error.error?.message || message; } catch { /* Keep the HTTP error. */ }
                throw new Error(message);
            }
            const data = await response.json(), image = data.data?.find(item => item.b64_json);
            if (revision !== credentialRevision()) throw new Error('OpenRouter connection changed.');
            if (!image) throw new Error('The image model returned no image bytes. Check its output modality and model ID.');
            const type = image.media_type || 'image/png';
            if (!['image/png', 'image/jpeg', 'image/webp'].includes(type)) throw new Error(`The model returned ${type}; choose a raster image model for carriers.`);
            const bytes = Uint8Array.from(atob(image.b64_json), char => char.charCodeAt(0));
            void window.ST3GGSession?.recordGeneration({ prompt, model, resolution, aspectRatio, size, references, bytes, type, usage: data.usage || null, status: 'complete', created: Date.now() });
            return { bytes, url: `data:${type};base64,${image.b64_json}`, type, model, usage: data.usage || null };
        } catch (error) {
            void window.ST3GGSession?.recordGeneration({ prompt, model, resolution, aspectRatio, size, status: 'interrupted', error: error.message, created: Date.now() });
            throw error;
        } finally { active.delete(controller); signal?.removeEventListener('abort', abort); }
    }
    async function plan({ brief, layers, reference, signal, model }) {
        const apiKey = settings().apiKey, revision = credentialRevision();
        if (!apiKey) throw new Error('Add your Agent API key in Model settings.');
        model = model || document.getElementById('planning-model')?.value.trim() || document.getElementById('aiagent-model').value;
        if (model === 'custom') model = document.getElementById('aiagent-custom-model').value.trim();
        if (!model) throw new Error('Choose a vision / planning model in Model settings.');
        const content = [{ type: 'text', text: `Plan a coherent image progression for a nested polyglot. Return ONLY JSON with a layers array of exactly ${layers.length} objects, each containing id (unchanged), prompt (self-contained image description) and role (short label). Keep the supplied order. Brief: ${brief}\nLayers: ${JSON.stringify(layers.map(n => ({ id: n.id, name: n.name, parent: n.parent?.id ?? null })))}` }];
        if (reference) content.push({ type: 'image_url', image_url: { url: reference } });
        const response = await fetch(`${endpoint}/chat/completions`, { method: 'POST', signal,
            headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'X-Title': 'ST3GG Sequence Planner' },
            body: JSON.stringify({ model, messages: [{ role: 'user', content }], response_format: { type: 'json_object' } }) });
        const result = await response.json();
        if (revision !== credentialRevision()) throw new Error('OpenRouter connection changed.');
        if (!response.ok) throw new Error(result.error?.message || `Sequence planning failed (${response.status}).`);
        const raw = result.choices?.[0]?.message?.content;
        const parsed = JSON.parse(String(raw || '').replace(/^```(?:json)?\s*|\s*```$/g, ''));
        if (!Array.isArray(parsed.layers) || parsed.layers.length !== layers.length || layers.some(n => !parsed.layers.some(p => String(p.id) === String(n.id) && typeof p.prompt === 'string' && p.prompt.trim()))) throw new Error('The planner returned an incomplete sequence. Your existing plan is retained.');
        return parsed.layers;
    }
    window.ST3GGImageAgent = { settings, configure, credentialRevision, models, generate, plan, cancel: () => { for (const controller of active) controller.abort(); } };
})();
