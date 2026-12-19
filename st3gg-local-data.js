/* Local data inventory and controls. Render text as text, never imported markup. */
(() => {
    'use strict';
    const S = ST3GGLocalStore, session = ST3GGSession;
    let panel, statusButton, warning, body, summary, revision = 0, refreshing = false, rerender = false;
    const el = (tag, text, cls) => { const node = document.createElement(tag); if (text !== undefined) node.textContent = text; if (cls) node.className = cls; return node; };
    const bytes = value => value == null ? 'Unavailable' : formatSize(value);
    const size = record => new Blob([JSON.stringify(record.data || record)]).size;
    const time = stamp => new Date(stamp).toLocaleString();
    function action(host, label, work, destructive = false) {
        const button = el('button', label, 'btn btn-secondary btn-sm'); button.type = 'button'; if (destructive) button.classList.add('local-danger');
        button.onclick = async () => { button.disabled = true; try { await work(); } catch (error) { message(error.message); } finally { button.disabled = false; } }; host.append(button); return button;
    }
    function message(text) { const note = document.getElementById('local-data-message'); note.textContent = text; note.scrollIntoView({ block: 'nearest' }); }
    function open() {
        document.getElementById('configuration-tab-btn').dispatchEvent(new CustomEvent('click', { detail: { loadModels: false } }));
        panel.open = true; panel.scrollIntoView({ block: 'start' }); void refresh();
    }
    function group(title, host = body) {
        const details = el('details'), heading = el('summary', title); details.append(heading); host.append(details); return details;
    }
    function checkbox(host, label, checked, work) {
        const wrap = el('label', undefined, 'local-option'), input = el('input'); input.type = 'checkbox'; input.checked = checked;
        input.onchange = async () => { try { await work(input.checked); } catch (error) { input.checked = !input.checked; message(error.message); } }; wrap.append(input, el('span', label)); host.append(wrap);
    }
    async function inventory() {
        const [projects, assets, library, history] = await Promise.all(['projects', 'assets', 'library', 'history'].map(name => S.list(name)));
        const sizes = new Map(assets.map(asset => [asset.id, asset.size])), uses = new Map();
        for (const [category, records] of [['projects', projects], ['library', library], ['history', history]]) for (const record of records) {
            for (const id of record.asset ? [record.asset] : S.references(record.data)) { if (!uses.has(id)) uses.set(id, []); uses.get(id).push({ category, id: record.id, name: record.name }); }
        }
        return { projects, assets, library, history, sizes, uses, total: assets.reduce((n, asset) => n + asset.size, 0) + [...projects, ...library, ...history].reduce((n, item) => n + size(item), 0) };
    }
    function limits(used, estimate, personalMB) {
        const personal = personalMB * 1024 * 1024;
        const ratio = Math.max(personal ? used / personal : 0, estimate?.quota ? estimate.usage / estimate.quota : 0);
        return ratio >= .95 ? 'Local storage is nearly full. Manage saved data or increase your personal budget.' : ratio >= .8 ? 'Local storage is approaching its allowance. Review saved data before adding large files.' : '';
    }
    async function usage() {
        const [data, estimate, protectedStorage] = await Promise.all([inventory(), navigator.storage?.estimate?.().catch(() => null), navigator.storage?.persisted?.().catch(() => false)]);
        warning.textContent = limits(data.total, estimate, session.settings.budgetMB); warning.hidden = !warning.textContent;
        summary.textContent = `${bytes(data.total)} of recorded content · ${estimate?.quota ? bytes(Math.max(0, estimate.quota - (estimate.usage || 0))) + ' estimated browser allowance remaining' : 'Browser allowance unavailable'} · ${protectedStorage ? 'Protected against automatic eviction' : 'Standard browser retention'}`;
        return data;
    }
    function assetDetails(host, ids, data) {
        const details = group('Images and files (' + ids.size + ')', host);
        for (const id of ids) {
            const row = group(id.slice(0, 12) + '… · ' + bytes(data.sizes.get(id)), details);
            row.append(el('p', 'Used by: ' + (data.uses.get(id) || []).map(item => item.name || item.category).join(', ')));
            action(row, 'Download file', async () => { const value = await S.get('assets', id); ST3GGTransfers.download(ST3GGTransfers.artifact({ blob: value.blob, name: id + '.bin', source: 'Local asset' })); });
            action(row, 'Preview file', async () => {
                const asset = await S.get('assets', id), raw = new Uint8Array(await asset.blob.arrayBuffer());
                const value = ST3GGWorkflow.fromBytes(raw, 'saved-file', 'Local data');
                row.querySelector('.local-file-preview')?.remove();
                if(value.blob.type.startsWith('image/')) {
                    const image=el('img');image.className='local-file-preview';image.alt='Saved image';
                    const reader=new FileReader();reader.onload=()=>{image.src=reader.result;row.append(image);};reader.readAsDataURL(value.blob);
                } else {let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(raw.slice(0,8192));}catch{text='Binary file · '+bytes(raw.length);}row.append(el('pre',text,'local-file-preview'));}
            });
        }
    }
    async function refresh() {
        if (!body) return;
        if (refreshing) { rerender = true; return; }
        refreshing = true; const version = ++revision;
        try {
            const data = await usage(); if (!panel.open || version !== revision) return;
            const settings=session.settings;
            for(const input of panel.querySelectorAll('[data-setting]'))input.checked=!!settings[input.dataset.setting];
            const expanded = new Set([...body.querySelectorAll('details[open]')].map(n => n.querySelector('summary').textContent));
            body.replaceChildren();
            const projects = group(`Projects (${data.projects.length})`); projects.open = true;
            if (!data.projects.length) projects.append(el('p', 'Your first edit will create an automatically saved workspace.'));
            for (const record of data.projects.sort((a, b) => b.updated - a.updated)) {
                const ids = S.references(record.data), assetSize = [...ids].reduce((n, id) => n + (data.sizes.get(id) || 0), 0);
                const freed = [...ids].filter(id => data.uses.get(id)?.length === 1).reduce((n, id) => n + (data.sizes.get(id) || 0), size(record));
                const row = group(record.name + (record.id === session.active?.id ? ' · current' : '') + ' · ' + bytes(assetSize + size(record)), projects);
                row.append(el('p', `Saved ${time(record.updated)} · deleting frees approximately ${bytes(freed)}. Shared assets remain.`));
                const actions = el('div', undefined, 'local-actions'); row.append(actions);
                action(actions, 'Open project', () => session.openProject(record.id));
                action(actions, 'Export project', () => session.exportProject(record.id));
                action(actions, 'Delete project', async () => { if (confirm(`Delete “${record.name}” from this browser? Approximately ${bytes(freed)} will be freed. Current open work stays in memory; its automatic saving will pause.`)) { await session.remove('projects', record.id); await refresh(); } }, true);
                assetDetails(row, ids, data);
                const detail = group('Prompts, settings and drafts', row);
                action(detail, 'Show saved details', async () => {
                    const value = await S.unpack(record.data);
                    // This inspector excludes raw binary, cycles, and credentials.
                    const seen = new WeakSet();
                    const text = JSON.stringify(value, (key, item) => {
                        if (S.secret(key)) return '[hidden]';
                        if (item instanceof Blob) return `[file: ${bytes(item.size)}]`;
                        if (ArrayBuffer.isView(item) || item instanceof ArrayBuffer) return `[binary: ${bytes(item.byteLength)}]`;
                        if (item && typeof item === 'object') { if (seen.has(item)) return '[reference]'; seen.add(item); if (item instanceof HTMLElement || (typeof AudioBuffer !== 'undefined' && item instanceof AudioBuffer)) return '[media]'; }
                        return item;
                    }, 2);
                    detail.querySelector('pre')?.remove(); detail.append(el('pre', text));
                });
            }
            for (const [category, label] of [['library', 'Carrier library'], ['history', 'Generation history']]) {
                const list = group(`${label} (${data[category].length})`);
                if (!data[category].length) list.append(el('p', 'No saved ' + label.toLowerCase() + '.'));
                for (const record of data[category].sort((a, b) => b.created - a.created)) {
                    const ids = record.asset ? new Set([record.asset]) : S.references(record.data);
                    const row = group(`${record.name || label} · ${time(record.created)}`, list);
                    assetDetails(row, ids, data);
                    if (category === 'history') action(row, 'Show prompt and result', async () => {
                        row.querySelector('pre')?.remove(); const saved = await S.unpack(record.data); row.append(el('pre', JSON.stringify({ ...saved, bytes: saved.bytes ? `[${bytes(saved.bytes.byteLength)}]` : undefined }, null, 2)));
                    });
                    action(row, 'Delete saved record', async () => { if (confirm('Delete this saved record? Files still used elsewhere will remain.')) { if (category === 'library') await PolyImageLibrary.remove(record.id); else await session.remove(category, record.id); await refresh(); } }, true);
                }
            }
            const preferences=group('Preferences and connection');
            preferences.append(el('p','Saving choices are shown above. Connection credentials never appear in project exports.'));
            for(const [label,storage]of [['Persistent preferences',localStorage],['Session preferences',sessionStorage]]) {
                for(const key of Object.keys(storage).filter(key=>/^(st3gg_|openrouter_)/.test(key))) {
                    const row=group(label+' · '+key,preferences);row.append(el('p',S.secret(key)?'Credential stored (hidden)':storage.getItem(key)));
                    action(row,'Remove saved preference',async()=>{if(S.secret(key))ST3GGImageAgent.configure({apiKey:''});else storage.removeItem(key);await refresh();});
                }
            }
            for (const item of body.querySelectorAll('details')) if (expanded.has(item.querySelector('summary').textContent)) item.open = true;
        } catch (error) { summary.textContent = 'Local data could not be read: ' + error.message; }
        finally { refreshing = false; if (rerender) { rerender = false; void refresh(); } }
    }
    document.addEventListener('DOMContentLoaded', () => {
        const container = document.getElementById('configuration-panel');
        panel = el('details', undefined, 'card'); panel.id = 'local-data-panel'; panel.append(el('summary', 'Local data'));
        panel.append(el('p', 'Projects and working data stay in this browser on this device. Nothing in this panel is uploaded. Clearing site data removes these saves.'));
        const note = el('p'); note.id = 'local-data-message'; note.setAttribute('role', 'status'); panel.append(note);
        summary = el('p', 'Loading storage information…'); summary.id = 'local-data-usage'; panel.append(summary);
        const controls = el('div', undefined, 'local-controls'); panel.append(controls);
        const options = [
            ['enabled', 'Automatically save and restore work'], ['inputs', 'Keep inputs, prompts, attachments and editing drafts'],
            ['outputs', 'Keep reusable results'], ['history', 'Keep generation history'], ['rememberPasswords', 'Remember payload passwords on this device']
        ];
        for (const [key, label] of options) { checkbox(controls, label, session.settings[key], value => session.configure({ [key]: value }));controls.lastElementChild.querySelector('input').dataset.setting=key; }
        checkbox(controls, 'Temporary session — pause autosave until reload', false, value => session.temporary(value));
        const budgetLabel = el('label', 'Personal storage budget (MB; 0 uses browser allowance)');
        const budget = el('input'); budget.id = 'local-data-budget'; budget.type = 'number'; budget.min = '0'; budget.step = '1'; budget.className = 'input'; budget.value = session.settings.budgetMB; budgetLabel.append(budget); controls.append(budgetLabel);
        action(controls, 'Apply budget', () => session.configure({ budgetMB: Number(budget.value) }));
        const actions = el('div', undefined, 'local-actions'); panel.append(actions);
        action(actions, 'Save as new project', async () => { const name = prompt('Project name', session.active?.name || 'My project'); if (name !== null) await session.saveAs(name); });
        const input = el('input'); input.type = 'file'; input.accept = '.zip,.st3gg'; input.hidden = true; input.id = 'local-project-import';
        input.onchange = async () => { const file = input.files[0]; input.value = ''; if (!file) return; try { await session.importProject(file); message('Project imported as a separate copy.'); } catch (error) { message(error.message); } }; panel.append(input);
        action(actions, 'Import project', () => input.click());
        action(actions, 'Protect saved data', async () => { const granted = await navigator.storage?.persist?.(); message(granted ? 'Browser protection enabled. You can still delete data yourself.' : 'The browser did not grant persistent storage. Automatic local saving remains available.'); await refresh(); });
        action(actions, 'Refresh usage', refresh);
        action(actions, 'Clear all saved application data', async () => { if (confirm('Delete all saved projects, files, history, preferences and connection credentials for ST3GG in this browser? Automatic saving will turn off. Open work stays in memory.')) { await session.clearAll(); await refresh(); } }, true);
        body = el('div'); body.id = 'local-data-inventory'; panel.append(body);
        panel.append(el('p', 'Saving choices affect future saves; use Delete to remove existing records. API keys are managed separately in Configuration and are never included in project exports. Browser allowance is an estimate, not guaranteed free disk space.'));
        container.prepend(panel); panel.addEventListener('toggle', () => { if (panel.open) void refresh(); });
        statusButton = action(document.getElementById('workflow-bar') || container, session.status, open); statusButton.id = 'local-save-status'; statusButton.setAttribute('aria-label', 'Local save status. Open Local data');
        warning = el('p', undefined, 'local-storage-warning'); warning.id = 'local-storage-warning'; warning.hidden = true; warning.setAttribute('role', 'status'); statusButton.after(warning);
        document.addEventListener('st3gg-save-status', event => { statusButton.textContent = event.detail; });
        document.addEventListener('st3gg-library-save-error', event => { warning.hidden = false; warning.textContent = event.detail; });
        document.addEventListener('st3gg-local-data-change', () => { void refresh(); });
        document.addEventListener('st3gg-session-ready', () => {
            options.forEach(([key], i) => { controls.querySelectorAll('input[type=checkbox]')[i].checked = session.settings[key]; }); budget.value = session.settings.budgetMB; void refresh();
        });
    });
    window.ST3GGLocalData = { open, refresh, inventory, limits };
})();
