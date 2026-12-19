/* Autosaved workspace and projects. Only explicit user actions start operations. */
(() => {
    'use strict';
    const S = ST3GGLocalStore, T = ST3GGTransfers;
    const defaults = { enabled: true, inputs: true, outputs: true, history: true, rememberPasswords: false, budgetMB: 0 };
    let settings = { ...defaults }, active = null, ready = false, restoring = false, paused = false, temporary = false, timer, queue = Promise.resolve(), dirty = false, lastSignature = '', status = 'Starting local storage…';
    const initialFields = new Map(), initialState = structuredClone(state);
    const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('st3gg-local-data') : null;
    const notice = message => { status = message; document.dispatchEvent(new CustomEvent('st3gg-save-status', { detail: message })); };
    const notifyChange = detail => { channel?.postMessage(detail); document.dispatchEvent(new CustomEvent('st3gg-local-data-change')); };
    const serial = work => { const result = queue.then(work); queue = result.catch(() => {}); return result; };
    const budget = () => settings.budgetMB * 1024 * 1024;
    const saving = () => ready && !restoring && !paused && !temporary && settings.enabled;
    function fields() {
        return [...document.querySelectorAll('.panel input[id], .panel select[id], .panel textarea[id]')].filter(el =>
            !el.closest('#local-data-panel, #polyglot-panel') && !['file', 'button', 'submit', 'hidden'].includes(el.type) && !/api.?key|token|key-toggle/i.test(el.id) && (settings.rememberPasswords || !(el.type === 'password' || /password/i.test(el.id))));
    }
    function formValues() {
        return Object.fromEntries(fields().filter(el => /output|result/.test(el.id) ? settings.outputs : settings.inputs).map(el => [el.id, ['checkbox', 'radio'].includes(el.type) ? el.checked : el.value]));
    }
    function capture() {
        const values = {};
        // Transient processing handles and running flags never resume as live jobs.
        for (const [key, value] of Object.entries(state)) if (!/Running|Aborted|IsPlaying|Context|Source$|Promise$|Controller$/.test(key) && (settings.outputs || !/Result|extracted|Extracted|Decoded|Encoded|Findings|Artifacts|Report|Inspection/.test(key))) values[key] = value;
        return {
            version: 1, fields: formValues(), state: settings.inputs ? values : {},
            polyglot: settings.inputs ? PolyFlow.session.capture() : null,
            outputs: settings.outputs ? T.sources() : [],
            tab: document.querySelector('.tabs .tab.active')?.dataset.tab || 'encode',
            modes: settings.inputs ? { polyglot: !!state.polyglotMode, matryoshka: !!state.matryoshkaMode, godmode: !!state.godmodeActive, textlab: textLabUnlocked } : {}
        };
    }
    async function flush() {
        clearTimeout(timer);
        return serial(async () => {
            if (!saving() || !dirty) return;
            dirty = false; notice('Saving…');
            try {
                const packed = await S.pack(capture(), settings);
                const signature = JSON.stringify(packed.data);
                if (!saving()) return;
                if (signature === lastSignature) { notice('Saved on this device'); return; }
                active ||= { id: crypto.randomUUID(), name: 'My workspace', revision: 0, created: Date.now() };
                active = await S.save({ ...active, data: packed.data }, packed.assets, active.revision, budget());
                lastSignature = signature; notice('Saved on this device'); notifyChange({ project: active.id });
            } catch (error) { dirty = true; notice('Couldn’t save: ' + error.message); throw error; }
        });
    }
    function changed() {
        if (!saving()) return;
        dirty = true; notice('Unsaved changes'); clearTimeout(timer);
        timer = setTimeout(() => { void flush().catch(() => {}); }, 800);
    }
    async function restore(record) {
        restoring = true; notice('Restoring saved work…');
        try {
            const saved = await S.unpack(record.data);
            validate(saved);
            ST3GGImageAgent.cancel();
            try { state.audioSource?.stop?.(); } catch { /* Playback may already have stopped. */ }
            for (const key of Object.keys(state)) delete state[key]; Object.assign(state, structuredClone(initialState), saved.state);
            state.aiAgentRunning = false; state.aiAgentAborted = true; state.audioIsPlaying = false;
            for (const el of fields()) {
                const value = saved.fields[el.id] ?? initialFields.get(el.id);
                if (value === undefined) continue;
                if (['checkbox', 'radio'].includes(el.type)) el.checked = !!value; else el.value = String(value);
            }
            if(!settings.rememberPasswords)for(const el of document.querySelectorAll('input[type=password],input[id*=password]'))if(!/api.?key/i.test(el.id))el.value='';
            setPayloadMode(state.payloadMode || 'text');setMatryoshkaPayloadMode(state.matryoshkaPayloadMode || 'text');setGodmodePayloadMode(state.godmodePayloadMode || 'text');
            setAgentMode(state.aiAgentMode || 'analyze');setCipherMode(state.godmodeCipherMode || 'manual');setGodmodeEmbedMode(state.godmodeEmbedMode || 'lsb');updateTextLabMethod();
            for (const [id, flag] of [['polyglot', 'polyglot'], ['matryoshka', 'matryoshka'], ['godmode', 'godmode'], ['textlab', 'textlab']]) {
                const tab = document.querySelector(`.tabs [data-tab="${id}"]`); if (tab) tab.style.display = saved.modes?.[flag] ? '' : 'none';
            }
            textLabUnlocked = !!saved.modes?.textlab;
            if (saved.polyglot) PolyFlow.session.restore(saved.polyglot);
            T.clear(); for (const item of saved.outputs) T.publish(item.id, T.artifact(item.value));
            // Recreate previews from saved bytes/canvases; never reuse expired object URLs.
            for (const [key, id] of [['carrierCanvas', 'encode-carrier-preview'], ['decodeCanvas', 'decode-image-preview'], ['analyzeCanvas', 'analyze-image-preview'], ['matryoshkaOuterCarrier', 'matryoshka-outer-preview'], ['matryoshkaDecodeCanvas', 'matryoshka-decode-preview'], ['godmodeCarrierCanvas', 'godmode-carrier-preview'], ['godmodeDecodeCanvas', 'godmode-decode-preview'], ['aiAgentRevealCanvas', 'aiagent-reveal-preview'], ['aiAgentConcealCanvas', 'aiagent-conceal-preview']]) {
                const el = document.getElementById(id); if (!el) continue;
                el.classList.toggle('hidden', !state[key]); if (state[key]) el.src = state[key].toDataURL(); else el.removeAttribute('src');
            }
            for(const name of ['encode','decode','analyze']) {
                if(state[name === 'encode' ? 'audioBuffer' : name+'AudioBuffer'])switchToAudioMode(name);else switchToImageMode(name);
            }
            updateCapacity(); if(document.getElementById('matryoshka-carrier-list'))refreshMatryoshkaCarrierList();
            for (const fn of [window.updateMethodOptions,window.updateDecodeMethodOptions,window.updateAudioMethodOptions,window.updateAudioDecodeMethodOptions,window.updateTextOverlayPreview,window.toggleZeroWidth]) if (fn) fn();
            if(state.analyzeFile)await ST3GGAnalysis.inspect(state.analyzeFile);
            const tab = document.querySelector(`.tabs [data-tab="${CSS.escape(saved.tab)}"]`);
            const target = tab && tab.style.display !== 'none' ? tab : document.querySelector('.tabs [data-tab="encode"]');
            if (target.dataset.tab === 'configuration') target.dispatchEvent(new CustomEvent('click', { detail: { loadModels: false } }));
            else target.click();
            active = record; paused = false; dirty = false; lastSignature = '';
            document.dispatchEvent(new CustomEvent('st3gg-feature-change'));
            notice(settings.enabled ? 'Saved on this device' : 'Automatic saving is off');
        } finally { restoring = false; }
    }
    function validate(value) {
        if (value?.version !== 1 || !value.fields || !value.state || !Array.isArray(value.outputs) || typeof value.tab !== 'string') throw new Error('Unsupported or invalid project.');
        for(const field of Object.values(value.fields))if(field!==null&&!['string','boolean'].includes(typeof field))throw new Error('Invalid saved field.');
        for(const [key,item]of Object.entries(value.state))if(item != null && (/Canvas$/.test(key)||key==='encodedResult') && !(item instanceof HTMLCanvasElement))throw new Error('Invalid saved media.');
        if (value.polyglot) {
            if (!value.polyglot.root || !Array.isArray(value.polyglot.templates)) throw new Error('Invalid layer workspace.');
            const visited = new Set(), ids = new Set();
            const walk = (node, parent = null) => {
                if (!node || visited.has(node) || !Array.isArray(node.entries) || !Number.isSafeInteger(node.id) || ids.has(node.id) || node.parent !== parent) throw new Error('Invalid layer tree.');
                visited.add(node); ids.add(node.id); PolyCore.path(node.name);
                for (const entry of node.entries) { PolyCore.path(entry.name); if (entry.child) walk(entry.child, node); }
            }; walk(value.polyglot.root);
        }
        for (const item of value.outputs) if (typeof item.id !== 'string' || !(item.value?.blob instanceof Blob)) throw new Error('Invalid saved output.');
    }
    async function saveAs(name) {
        if (!name?.trim()) throw new Error('Enter a project name.');
        return serial(async () => {
            const packed = await S.pack(capture(), settings), record = { id: crypto.randomUUID(), name: name.trim(), revision: 0, created: Date.now(), data: packed.data };
            active = await S.save(record, packed.assets, 0, budget()); paused = false; lastSignature = JSON.stringify(packed.data); dirty = false;
            notice(temporary || !settings.enabled ? 'Project saved; automatic saving is off' : 'Saved on this device'); notifyChange({ project: active.id }); return active;
        });
    }
    async function openProject(id) { await flush(); return serial(async () => { const record = await S.get('projects', id); if (!record) throw new Error('Project no longer exists.'); await restore(record); }); }
    async function configure(values) {
        const next = { ...settings, ...values };
        if (!Number.isFinite(next.budgetMB) || next.budgetMB < 0) throw new Error('Use a positive storage budget or 0 for no personal limit.');
        clearTimeout(timer); settings = next;
        await serial(() => S.put('meta', { id: 'settings', value: settings }));
        if (saving()) changed(); else notice(temporary ? 'Temporary session — not saved' : 'Automatic saving is off');
        notifyChange({ settings: true });
    }
    async function recordGeneration(record) {
        if (!saving() || !settings.history) return;
        return serial(async () => {
            try {
                active ||= { id: crypto.randomUUID(), name: 'My workspace', revision: 0, created: Date.now() };
                const packed = await S.pack(record, settings);
                if (!saving() || !settings.history) return;
                await S.content('history', { id: crypto.randomUUID(), project: active.id, created: Date.now(), name: record.model || record.source || 'Generation', data: packed.data }, packed.assets); changed();notifyChange({ history: true });
            } catch (error) { notice('Couldn’t save generation history: ' + error.message); }
        });
    }
    async function exportProject(id) {
        if (id === active?.id) await flush();
        const record = await S.get('projects', id); if (!record) throw new Error('Save a project first.');
        const packed = await S.pack(await S.unpack(record.data)), assets=new Map(packed.assets.map(a=>[a.id,a])), history=[];
        for(const item of await S.list('history'))if(item.project===id){const value=await S.pack(await S.unpack(item.data));history.push({name:item.name,created:item.created,data:value.data});for(const asset of value.assets)assets.set(asset.id,asset);}
        const entries = [{ name: 'project.json', bytes: new TextEncoder().encode(JSON.stringify({ format: 'st3gg-project', version: 1, name: record.name, data: packed.data, history })) }];
        for (const asset of assets.values()) entries.push({ name: 'assets/' + asset.id, bytes: new Uint8Array(await asset.blob.arrayBuffer()) });
        const bytes = await PolyCore.writeZip(entries); T.download(T.artifact({ blob: new Blob([bytes], { type: 'application/zip' }), name: record.name.replace(/[^\w .-]/g, '_') + '.st3gg.zip', source: 'Project export' }));
    }
    async function importProject(file) {
        const zip = await PolyCore.readZip(new Uint8Array(await file.arrayBuffer()));
        if (zip.entries.some(e => e.issue || e.bytes == null)) throw new Error('Project archive contains unreadable or damaged entries.');
        const manifests = zip.entries.filter(e => e.name === 'project.json'); if (manifests.length !== 1) throw new Error('Choose an ST3GG project export.');
        const manifest = JSON.parse(new TextDecoder().decode(manifests[0].bytes));
        if (manifest.format !== 'st3gg-project' || manifest.version !== 1 || typeof manifest.name !== 'string') throw new Error('Unsupported project export.');
        const assets = new Map();
        if(manifest.history && !Array.isArray(manifest.history))throw new Error('Invalid project history.');
        for (const id of S.references([manifest.data,manifest.history||[]])) {
            const matches = zip.entries.filter(e => e.name === 'assets/' + id); if (matches.length !== 1 || await S.hash(matches[0].bytes) !== id) throw new Error('Missing or damaged project asset.');
            assets.set(id, { id, blob: new Blob([matches[0].bytes]), size: matches[0].bytes.length });
        }
        const decoded = await S.unpack(manifest.data, id => assets.get(id)); validate(decoded);
        // Repack to apply this browser's password policy to imported records.
        const packed = await S.pack(decoded, settings), importedHistory=[];
        for(const item of manifest.history||[]){if(typeof item.name!=='string'||!Number.isFinite(item.created))throw new Error('Invalid history record.');const value=await S.pack(await S.unpack(item.data,id=>assets.get(id)),settings);importedHistory.push({id:crypto.randomUUID(),name:item.name,created:item.created,data:value.data});for(const asset of value.assets)packed.assets.push(asset);}
        await flush();
        return serial(async () => {
            const id=crypto.randomUUID();for(const item of importedHistory)item.project=id;
            const record = await S.save({ id, name: manifest.name + ' (imported)', created: Date.now(), data: packed.data }, packed.assets, 0, budget(), importedHistory);
            await restore(record); notifyChange({ project: record.id }); return record;
        });
    }
    async function remove(name, id) {
        if (!['projects', 'history'].includes(name)) throw new Error('Unknown data category.');
        clearTimeout(timer); if (name === 'projects' && active?.id === id) { paused = true; dirty = false; }
        await serial(() => S.remove(name, id));
        if (name === 'projects' && active?.id === id) { active = null; notice('Project deleted; current work is unsaved. Save as a new project to keep it.'); }
        notifyChange({ removed: id, category: name });
    }
    async function clearAll() {
        clearTimeout(timer); paused = true; dirty = false; ST3GGImageAgent.cancel();
        await PolyImageLibrary.migrate().catch(() => {});
        await serial(() => S.transaction(['projects', 'assets', 'history', 'library', 'meta'], 'readwrite', tx => {
            for (const name of ['projects', 'assets', 'history', 'library', 'meta']) tx.objectStore(name).clear();
            settings = { ...defaults, enabled: false }; tx.objectStore('meta').put({ id: 'settings', value: settings });
        }));
        await PolyImageLibrary.clearLegacy();
        ST3GGImageAgent.configure({ apiKey: '' });
        for (const storage of [localStorage, sessionStorage]) {
            for (const key of Object.keys(storage)) {
                if (/^(st3gg_|openrouter_)/.test(key) && key !== 'st3gg_openrouter_browser') storage.removeItem(key);
            }
        }
        active = null;
        notifyChange({ cleared: true }); notice('Saved application data cleared. Automatic saving is off.');
    }
    channel?.addEventListener('message', event => {
        const detail = event.data;
        if (detail.cleared || detail.settings || (detail.project && detail.project === active?.id) || (detail.removed && detail.removed === active?.id)) { paused = true; clearTimeout(timer); notice('Saved data changed in another tab. Reload to restore it, or save this work as a new project.'); }
        document.dispatchEvent(new CustomEvent('st3gg-local-data-change'));
    });
    document.addEventListener('DOMContentLoaded', async () => {
        for (const el of fields()) initialFields.set(el.id, ['checkbox', 'radio'].includes(el.type) ? el.checked : el.value);
        try {
            settings = { ...defaults, ...(await S.get('meta', 'settings'))?.value };
            const id = (await S.get('meta', 'active'))?.value, record = id && await S.get('projects', id);
            if (record && settings.enabled) await restore(record); else notice(settings.enabled ? 'Automatic local saving ready' : 'Automatic saving is off');
            ready = true; await PolyImageLibrary.migrate();
        } catch (error) { paused = true; ready = true; notice('Local storage unavailable: ' + error.message); }
        document.dispatchEvent(new CustomEvent('st3gg-session-ready'));
    });
    for (const event of ['input', 'change', 'click']) document.addEventListener(event, e => { if (!e.target.closest?.('#local-data-panel, #local-data-dialog, #local-save-status')) changed(); });
    for (const event of ['st3gg-session-change', 'st3gg-work-changed']) document.addEventListener(event, changed);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void flush().catch(() => {}); });
    window.addEventListener('beforeunload', event => { if (dirty && saving()) { event.preventDefault(); event.returnValue = ''; } });
    window.ST3GGSession = { capture, flush, changed, saveAs, openProject, configure, recordGeneration, exportProject, importProject, remove, clearAll,
        get settings() { return { ...settings }; }, get active() { return active; }, get status() { return status; }, get ready() { return ready; }, get canSave() { return saving(); },
        temporary(value) { temporary = value; clearTimeout(timer); if (value) notice('Temporary session — not saved'); else changed(); }, get isTemporary() { return temporary; }
    };
})();
