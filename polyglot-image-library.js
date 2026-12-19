/* Explicitly saved carriers and image + ZIP files in the shared local asset store. */
(() => {
    'use strict';
    const S = ST3GGLocalStore;
    const changeEvent = 'st3gg-carrier-library-change';
    const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(changeEvent) : null;
    let migration;

    function changed() {
        document.dispatchEvent(new Event(changeEvent));
        document.dispatchEvent(new Event('st3gg-local-data-change'));
    }
    function announce() { changed(); channel?.postMessage(null); }
    channel?.addEventListener('message', changed);

    async function legacyStore(mode, action) {
        const databases = indexedDB.databases ? await indexedDB.databases() : null;
        if (databases && !databases.some(db => db.name === 'st3gg-image-library')) return;
        const db = await S.request(indexedDB.open('st3gg-image-library'));
        try {
            if (!db.objectStoreNames.contains('images')) return;
            const tx = db.transaction('images', mode);
            const complete = new Promise((resolve, reject) => {
                tx.oncomplete = resolve;
                tx.onabort = () => reject(tx.error);
            });
            const [result] = await Promise.all([action(tx.objectStore('images')), complete]);
            return result;
        } finally { db.close(); }
    }

    async function migrateLegacy() {
        const items = await legacyStore('readonly', store => S.request(store.getAll()));
        if (!items?.length) return;
        const prepared = await Promise.all(items.map(async item => {
            const id = await S.hash(item.bytes);
            const type = item.type || '';
            return {
                legacy: item,
                record: { id, asset: id, name: item.name, type, created: item.created },
                asset: { id, blob: new Blob([item.bytes], { type }), size: item.bytes.length }
            };
        }));
        await S.transaction(['assets', 'library'], 'readwrite', async tx => {
            const library = tx.objectStore('library');
            for (const { record, asset } of prepared) {
                if (await S.request(library.get(record.id))) continue;
                tx.objectStore('assets').put(asset);
                library.put(record);
            }
        });
        await legacyStore('readwrite', async store => {
            for (const { legacy } of prepared) {
                const current = await S.request(store.get(legacy.id));
                if (current && current.created === legacy.created && current.name === legacy.name) store.delete(legacy.id);
            }
        });
        announce();
    }

    function migrate() {
        if (!migration) {
            const task = navigator.locks?.request('st3gg-carrier-library-migration', migrateLegacy) ?? migrateLegacy();
            migration = task.catch(error => { migration = null; throw error; });
        }
        return migration;
    }

    async function save(name, bytes, type = '') {
        if (!PolyCore.format(bytes) && !type.startsWith('image/')) throw new Error('Choose an image to save.');
        await migrate();
        const copy = bytes.slice();
        const id = await S.hash(copy);
        await S.content('library', { id, asset: id, name, type, created: Date.now() },
            [{ id, blob: new Blob([copy], { type }), size: copy.length }]);
        announce();
    }

    async function withBytes(tx, item) {
        if (!item) return;
        const asset = await S.request(tx.objectStore('assets').get(item.asset));
        if (asset) return { ...item, bytes: asset.blob };
    }

    async function list() {
        await migrate();
        const items = await S.transaction(['library', 'assets'], 'readonly', async tx => {
            const records = await S.request(tx.objectStore('library').getAll());
            return Promise.all(records.map(record => withBytes(tx, record)));
        });
        const saved = await Promise.all(items.filter(Boolean).map(async item => ({
            ...item, bytes: new Uint8Array(await item.bytes.arrayBuffer())
        })));
        return saved.sort((a, b) => b.created - a.created);
    }

    async function get(id) {
        await migrate();
        const item = await S.transaction(['library', 'assets'], 'readonly', async tx =>
            withBytes(tx, await S.request(tx.objectStore('library').get(id))));
        if (item) return { ...item, bytes: new Uint8Array(await item.bytes.arrayBuffer()) };
    }

    async function remove(id) {
        await migrate();
        await S.remove('library', id);
        announce();
    }

    async function clear() {
        await migrate();
        await S.transaction(['projects', 'assets', 'history', 'library'], 'readwrite', async tx => {
            tx.objectStore('library').clear();
            await S.collect(tx);
        });
        announce();
    }

    async function clearLegacy() {
        await legacyStore('readwrite', store => S.request(store.clear()));
        announce();
    }

    window.PolyImageLibrary = Object.freeze({ save, list, get, remove, clear, migrate, clearLegacy, changeEvent });
})();
