const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('index.html', 'utf8');
function loadFunctions(names) {
    const context = vm.createContext({Uint8Array, DataView, Blob, Response, CompressionStream,
        DecompressionStream, TextEncoder, TextDecoder, crypto: require('node:crypto').webcrypto});
    const constants = html.slice(html.indexOf('        const MAGIC_BYTES'), html.indexOf('        // ============== STATE'));
    vm.runInContext(constants, context);
    for (const name of names) {
        const match = html.match(new RegExp('        (?:async )?function ' + name + '\\([^]*?\\n        \\}'));
        assert.ok(match, `Missing product function ${name}`);
        vm.runInContext(match[0], context);
    }
    return context;
}
function canvas(width = 32, height = 32) {
    let data = new Uint8Array(width * height * 4).fill(255);
    return {width, height, getContext() { return {getImageData() {return {data};},
        putImageData(image) { data = image.data; }}; }};
}


module.exports = {loadFunctions, canvas};
