/* Explicitly saved carrier images. Session work stays in the workbench. */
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

    // Walk the image container and save through its end marker, without reading any archive entries.
    function imageEnd(bytes, format) {
        const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        if (format === 'png') {
            for (let at = 8; at + 12 <= bytes.length;) {
                const length = view.getUint32(at);
                const end = at + 12 + length;
                if (end > bytes.length) break;
                if (view.getUint32(at + 4) === 0x49454e44 && length === 0) return end;
                at = end;
            }
        } else if (format === 'jpg') {
            for (let at = 2; at < bytes.length;) {
                if (bytes[at++] !== 0xff) continue;
                while (bytes[at] === 0xff) at++;
                const marker = bytes[at++];
                if (marker === 0xd9) return at;
                if (marker === 0 || marker === 1 || (marker >= 0xd0 && marker <= 0xd7)) continue;
                if (at + 2 > bytes.length) break;
                const length = view.getUint16(at);
                if (length < 2 || at + length > bytes.length) break;
                at += length;
            }
        }
        throw new Error('The image could not be saved because its end marker is missing.');
    }

    function save(name, bytes, type = '') {
        return write(async () => {
            const format = PolyCore.format(bytes);
            if (!format && !type.startsWith('image/')) throw new Error('Choose an image to save as a carrier.');
            const copy = bytes.slice(0, format ? imageEnd(bytes, format) : bytes.length);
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
