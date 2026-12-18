/* Explicitly saved carriers and image + ZIP files. Session work stays in the workbench. */
(function () {
    'use strict';
    const changeEvent = 'st3gg-carrier-library-change';
    const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(changeEvent) : null;
    let database;
    let writes = Promise.resolve();

    function db() {
        if (!database) {
            database = new Promise((resolve, reject) => {
                const request = indexedDB.open('st3gg-image-library', 1);
                request.onupgradeneeded = () => request.result.createObjectStore('images', { keyPath: 'id' });
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error);
            }).catch(error => {
                database = null;
                throw error;
            });
        }
        return database;
    }

    async function transaction(mode, action) {
        const connection = await db();
        return new Promise((resolve, reject) => {
            const tx = connection.transaction('images', mode);
            const request = action(tx.objectStore('images'));
            tx.oncomplete = () => resolve(request.result);
            tx.onabort = () => reject(tx.error || request.error);
        });
    }

    function changed() { document.dispatchEvent(new Event(changeEvent)); }
    channel?.addEventListener('message', changed);

    function write(action) {
        const result = writes.then(async () => {
            await action();
            changed();
            channel?.postMessage(null);
        });
        writes = result.catch(() => {});
        return result;
    }

    async function save(name, bytes, type = '') {
        if (!PolyCore.format(bytes) && !type.startsWith('image/')) throw new Error('Choose an image to save.');
        const copy = bytes.slice();
        return write(async () => {
            const digest = await crypto.subtle.digest('SHA-256', copy);
            const id = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
            await transaction('readwrite', store => store.put({ id, name, bytes: copy, type, created: Date.now() }));
        });
    }

    async function list() {
        const items = await transaction('readonly', store => store.getAll());
        return items.sort((a, b) => b.created - a.created);
    }

    const get = id => transaction('readonly', store => store.get(id));
    const remove = id => write(() => transaction('readwrite', store => store.delete(id)));
    const clear = () => write(() => transaction('readwrite', store => store.clear()));
    window.PolyImageLibrary = Object.freeze({ save, list, get, remove, clear, changeEvent });
})();
