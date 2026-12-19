/* Local-only persistence. No network, external libraries, or executable project files. */
(() => {
    'use strict';
    const stores = ['projects', 'assets', 'library', 'history', 'meta'];
    const secret = key => /password|api.?key|access.?token|authorization|secret.?key|^st3gg_openrouter_(?:browser|session)$/i.test(key);
    const unsafe = key => ['__proto__', 'prototype', 'constructor'].includes(key);
    const request = req => new Promise((resolve, reject) => { req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
    let opening;
    function open() {
        if (!opening) opening = new Promise((resolve, reject) => {
            const req = indexedDB.open('st3gg-local-data', 1);
            req.onupgradeneeded = () => { for (const name of stores) req.result.createObjectStore(name, { keyPath: 'id' }); };
            req.onsuccess = () => { req.result.onversionchange = () => { req.result.close(); opening = null; }; resolve(req.result); };
            req.onerror = () => { opening = null; reject(req.error); };
            req.onblocked = () => document.dispatchEvent(new CustomEvent('st3gg-storage-blocked'));
        });
        return opening;
    }
    async function transaction(names, mode, action) {
        const db = await open();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(names, mode); let result, failure;
            tx.oncomplete = () => resolve(result);
            tx.onabort = tx.onerror = () => reject(failure || tx.error || new Error('Storage transaction failed.'));
            Promise.resolve().then(() => action(tx)).then(value => { result = value; }, error => { failure = error; try { tx.abort(); } catch { reject(error); } });
        });
    }
    const list = name => transaction([name], 'readonly', tx => request(tx.objectStore(name).getAll()));
    const get = (name, id) => transaction([name], 'readonly', tx => request(tx.objectStore(name).get(id)));
    const put = (name, value) => transaction([name], 'readwrite', tx => request(tx.objectStore(name).put(value)));
    async function hash(bytes) {
        return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(n => n.toString(16).padStart(2, '0')).join('');
    }
    async function pack(value, { rememberPasswords = false } = {}) {
        const assets = new Map(), seen = new Map(); let serial = 0;
        async function binary(blob, kind, extra = {}) {
            const bytes = await blob.arrayBuffer(), id = await hash(bytes);
            assets.set(id, { id, blob: new Blob([bytes]), size: bytes.byteLength });
            return { $type: kind, asset: id, mime: blob.type, ...extra };
        }
        async function visit(item, key = '') {
            if (/api.?key|access.?token|authorization|secret.?key/i.test(key) || (!rememberPasswords && secret(key))) return null;
            if (item == null || ['string', 'boolean'].includes(typeof item)) return item;
            if (typeof item === 'number') return Number.isFinite(item) ? item : null;
            if (typeof item !== 'object') return null;
            if (item instanceof Blob) return binary(item, item instanceof File ? 'file' : 'blob', item instanceof File ? { name: item.name, modified: item.lastModified } : {});
            if (ArrayBuffer.isView(item)) return binary(new Blob([new Uint8Array(item.buffer, item.byteOffset, item.byteLength)]), 'typed', { array: item.constructor.name });
            if (item instanceof ArrayBuffer) return binary(new Blob([item]), 'buffer');
            if (item instanceof HTMLCanvasElement) {
                const blob = await new Promise(resolve => item.toBlob(resolve, 'image/png'));
                if (!blob) throw new Error('Could not save an image.');
                return binary(blob, 'canvas');
            }
            if (item instanceof HTMLImageElement) {
                if (!item.complete || !item.naturalWidth) return null;
                const blob = await new Promise(resolve => imageToCanvas(item).toBlob(resolve, 'image/png'));
                return binary(blob, 'image');
            }
            if (typeof AudioBuffer !== 'undefined' && item instanceof AudioBuffer) return { $type: 'audio', rate: item.sampleRate, channels: await Promise.all(Array.from({ length: item.numberOfChannels }, (_, i) => visit(item.getChannelData(i)))) };
            if (item instanceof Date) return { $type: 'date', value: item.toISOString() };
            if (seen.has(item)) return { $ref: seen.get(item) };
            if (!(Array.isArray(item) || item instanceof Map || item instanceof Set || Object.getPrototypeOf(item) === Object.prototype || Object.getPrototypeOf(item) === null)) return null;
            const id = ++serial; seen.set(item, id);
            // Traverse graphs in definition order so references never precede their objects.
            if (Array.isArray(item) || item instanceof Set) { const values=[];for(const value of item)values.push(await visit(value));return {$id:id,$type:Array.isArray(item)?'array':'set',values}; }
            if (item instanceof Map) { const values=[];for(const [k,v]of item)values.push([await visit(k),await visit(v)]);return {$id:id,$type:'map',values}; }
            const values = {};
            for (const [k, v] of Object.entries(item)) if (!unsafe(k) && typeof v !== 'function') values[k] = await visit(v, k);
            return { $id: id, $type: 'object', values };
        }
        return { data: await visit(value), assets: [...assets.values()] };
    }
    function references(data, found = new Set()) {
        if (data && typeof data === 'object') {
            if (typeof data.asset === 'string' && ['file','blob','buffer','typed','canvas','image'].includes(data.$type)) found.add(data.asset);
            for (const value of Object.values(data)) references(value, found);
        }
        return found;
    }
    async function unpack(data, load = id => get('assets', id)) {
        const seen = new Map(), binary = new Map();
        async function visit(item) {
            if (item == null || typeof item !== 'object') return item;
            if ('$ref' in item) { if (!seen.has(item.$ref)) throw new Error('Invalid project reference.'); return seen.get(item.$ref); }
            if (item.asset) {
                if (!/^[a-f0-9]{64}$/.test(item.asset)) throw new Error('Invalid asset identifier.');
                if (!binary.has(item.asset)) binary.set(item.asset, Promise.resolve(load(item.asset)).then(value => { if (!value?.blob) throw new Error('A saved asset is missing.'); return value.blob; }));
                const blob = await binary.get(item.asset);
                if (item.$type === 'blob') return new Blob([blob], { type: item.mime });
                if (item.$type === 'file') return new File([blob], item.name, { type: item.mime, lastModified: item.modified });
                if (item.$type === 'buffer') return blob.arrayBuffer();
                if (item.$type === 'typed') {
                    const types = { Uint8Array, Uint8ClampedArray, Uint16Array, Uint32Array, Int8Array, Int16Array, Int32Array, Float32Array, Float64Array, DataView };
                    if (!Object.hasOwn(types, item.array)) throw new Error('Unsupported asset type.');
                    return new types[item.array](await blob.arrayBuffer());
                }
                if (item.$type === 'canvas' || item.$type === 'image') {
                    const url = URL.createObjectURL(blob);
                    try { const image = new Image(); image.src = url; await image.decode(); return item.$type === 'image' ? image : imageToCanvas(image); } finally { URL.revokeObjectURL(url); }
                }
                throw new Error('Unsupported asset descriptor.');
            }
            if (item.$type === 'date') return new Date(item.value);
            if (item.$type === 'audio') {
                const channels = []; for (const channel of item.channels) channels.push(await visit(channel));
                const audio = new AudioBuffer({ numberOfChannels: channels.length, length: channels[0].length, sampleRate: item.rate });
                channels.forEach((value, i) => audio.copyToChannel(value, i)); return audio;
            }
            if (!['object', 'array', 'map', 'set'].includes(item.$type) || !Number.isInteger(item.$id) || seen.has(item.$id)) throw new Error('Invalid project structure.');
            const result = item.$type === 'array' ? [] : item.$type === 'map' ? new Map() : item.$type === 'set' ? new Set() : {};
            seen.set(item.$id, result);
            if (item.$type === 'object') {
                for (const [key, value] of Object.entries(item.values)) { if (unsafe(key)) throw new Error('Unsafe project field.'); result[key] = await visit(value); }
            } else for (const value of item.values) {
                if (item.$type === 'map') result.set(await visit(value[0]), await visit(value[1]));
                else if (item.$type === 'set') result.add(await visit(value)); else result.push(await visit(value));
            }
            return result;
        }
        return visit(data);
    }
    async function collect(tx) {
        const used = new Set();
        for (const name of ['projects', 'history', 'library']) for (const record of await request(tx.objectStore(name).getAll())) {
            if (record.asset) used.add(record.asset); else references(record.data, used);
        }
        const store = tx.objectStore('assets');
        await new Promise((resolve, reject) => { const req = store.openKeyCursor(); req.onerror = () => reject(req.error); req.onsuccess = () => { const cursor = req.result; if (!cursor) return resolve(); if (!used.has(cursor.key)) store.delete(cursor.key); cursor.continue(); }; });
    }
    async function save(record, assets, expectedRevision, budget = 0, history = []) {
        return transaction(stores, 'readwrite', async tx => {
            const projects = tx.objectStore('projects'), old = await request(projects.get(record.id));
            if ((old?.revision || 0) !== expectedRevision) throw new Error('This project changed in another tab. Open its saved copy or save your work as a new project.');
            for (const asset of assets) tx.objectStore('assets').put(asset);
            const saved = { ...record, revision: expectedRevision + 1, updated: Date.now() }; projects.put(saved);
            for(const item of history)tx.objectStore('history').put(item);
            await collect(tx);
            if (budget) {
                const sizes = await request(tx.objectStore('assets').getAll());
                let total = sizes.reduce((n, a) => n + a.size, 0);
                for(const category of ['projects','library','history'])for(const item of await request(tx.objectStore(category).getAll()))total+=new Blob([JSON.stringify(item)]).size;
                if (total > budget) throw new Error('Your local storage budget would be exceeded. Increase it or remove saved data.');
            }
            tx.objectStore('meta').put({ id: 'active', value: record.id }); return saved;
        });
    }
    async function content(name, record, assets) {
        return transaction(stores, 'readwrite', async tx => {
            const settings = (await request(tx.objectStore('meta').get('settings')))?.value;
            if (settings?.enabled === false && name !== 'library') return;
            for (const asset of assets) tx.objectStore('assets').put(asset);
            tx.objectStore(name).put(record);
            if (settings?.budgetMB) {
                let total = 0;
                for (const asset of await request(tx.objectStore('assets').getAll())) total += asset.size;
                for (const category of ['projects', 'library', 'history']) for (const item of await request(tx.objectStore(category).getAll())) total += new Blob([JSON.stringify(item)]).size;
                if (total > settings.budgetMB * 1024 * 1024) throw new Error('Your local storage budget would be exceeded.');
            }
        });
    }
    async function remove(name, id) {
        return transaction(stores, 'readwrite', async tx => { tx.objectStore(name).delete(id); await collect(tx); });
    }
    window.ST3GGLocalStore = Object.freeze({ open, transaction, request, list, get, put, hash, pack, unpack, references, save, content, remove, collect, secret });
})();
