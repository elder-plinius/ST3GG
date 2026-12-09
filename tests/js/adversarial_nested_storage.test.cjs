const {test} = require('node:test');
const assert = require('node:assert/strict');
const {loadFunctions, canvas} = require('./load_browser.cjs');

const names = ['rememberStegPixels', 'imageBytesToStegCanvas', 'getStegPixels', 'stegCanvasToPngBlob', 'validateLsbConfig', 'bytesToBits',
    'bitsToBytes', 'crc32', 'compress', 'decompress', 'createHeader', 'parseHeader', 'encode',
    'extractRawBits', 'findStegHeader', 'decode', 'readPngChunks', 'parsePngToPixels',
    'pngBytesToCanvas', 'formatSize', 'isImageData', 'extractFileFromData',
    'matryoshkaDecode', 'matryoshkaEncode'];

// This is an adversarial backing store: native draw/read loses transparent RGB
// bits. The product's nested PNG loading path must use retained raw bytes.
function destructiveCanvas() {
    let pixels = new Uint8Array();
    const target = {width:0, height:0};
    target.getContext = () => ({
        createImageData(width, height) {return {data:new Uint8Array(width * height * 4)};},
        getImageData() {return {data:pixels.slice()};},
        putImageData(image) {pixels = image.data.map((value,i) => i % 4 === 3 ? value : 0);},
        drawImage(image) {pixels = image.pixels.map((value,i) => i % 4 === 3 ? value : 0);},
    });
    return target;
}

for (const withFilename of [false, true]) {
    test(`nested PNG recursion preserves transparent payload bytes (filename=${withFilename})`, async () => {
        const api = loadFunctions(names);
        api.document = {createElement: () => destructiveCanvas()};
        api.createImageBitmap = async blob => api.parsePngToPixels(new Uint8Array(await blob.arrayBuffer()));
        api.smartScan = async carrier => api.findStegHeader(carrier) ? [{
            name:'STEG-HEADER', status:'STEG_DETECTED', channels:'RGBA', bits:3,
        }] : [];
        const inner = canvas(32,32);
        inner.getContext().getImageData().data.fill(201);
        const secret = new TextEncoder().encode('independent adversarial nested secret');
        await api.encode(inner, secret, 'RGBA', 3);
        const png = new Uint8Array(await (await api.stegCanvasToPngBlob(inner)).arrayBuffer());
        const name = new TextEncoder().encode('inner.png');
        const payload = withFilename ? new Uint8Array(1 + name.length + png.length) : png;
        if (withFilename) {
            payload[0] = name.length;
            payload.set(name, 1);
            payload.set(png, name.length + 1);
        }
        const outer = canvas(128,128);
        await api.encode(outer, payload, 'RGBA', 3);
        const result = await api.matryoshkaDecode(outer);
        assert.equal(result[0].nestedResults.length, 1, result[0].preview);
        assert.equal(result[0].nestedResults[0].type, 'text');
        assert.deepEqual(result[0].nestedResults[0].rawData, secret);
    });
}

test('nested LSB capacity uses prepared bytes rather than raw input size', async () => {
    const api = loadFunctions(names);
    const carrier = canvas(32,32);
    const payload = new Uint8Array(5000);
    // The lower-level encoder proves this payload fits after compression.
    await api.encode(carrier, payload, 'RGBA', 2);
    const result = await api.matryoshkaEncode(payload, [{canvas:carrier, width:32, height:32, name:'carrier.png'}]);
    assert.deepEqual(await api.decode(result.canvas), payload);
});

test('a different product encoder invalidates the earlier LSB pixel cache', async () => {
    const fs = require('node:fs');
    const vm = require('node:vm');
    const api = loadFunctions([...names, 'findPvdRange', 'pvdEncode', 'pvdDecode']);
    const source = fs.readFileSync('index.html', 'utf8');
    const ranges = source.match(/        const PVD_RANGES = \{[\s\S]*?\n        \};/);
    assert.ok(ranges);
    vm.runInContext(ranges[0], api);
    const carrier = canvas(32,32);
    await api.encode(carrier, new TextEncoder().encode('first LSB payload'), 'RGB', 1);
    const second = new TextEncoder().encode('replacement PVD payload');
    await api.pvdEncode(carrier, second);
    // Native canvas now contains a new, independently decodable PVD message.
    assert.deepEqual(await api.pvdDecode(carrier), second);
    const expectedPixels = carrier.getContext().getImageData().data.slice();
    const exported = new Uint8Array(await (await api.stegCanvasToPngBlob(carrier)).arrayBuffer());
    const parsed = await api.parsePngToPixels(exported);
    assert.deepEqual(parsed.pixels, expectedPixels,
        'export returned obsolete LSB pixels instead of the current PVD image');
});

for (const [label, options, expectedError] of [
    ['unknown mode', {embedMode:'typo'}, /embedding mode/],
    ['unknown channels', {channelName:'typo'}, /Channels/],
    ['zero bit width', {bits:0}, /bit range/],
    ['too many bit planes', {bits:9}, /bit range/],
    ['empty carrier stack', {count:0}, /carrier images/],
    ['too deep carrier stack', {count:12}, /carrier images/],
]) {
    test(`nested encode rejects ${label} before claiming success`, async () => {
        const api = loadFunctions(names);
        const carriers = Array.from({length:options.count ?? 1}, () => ({
            canvas:canvas(32,32),width:32,height:32,name:'carrier.png',
        }));
        await assert.rejects(api.matryoshkaEncode(new Uint8Array([1]), carriers,
            options.channelName ?? 'RGBA', options.bits ?? 2, options.embedMode ?? 'lsb'), expectedError);
    });
}

test('nested actual-size capacity checks still reject incompressible data without modifying carrier', async () => {
    const api = loadFunctions(names);
    const carrier = canvas(32,32);
    const original = carrier.getContext().getImageData().data.slice();
    const {createHash} = require('node:crypto');
    const payload = new Uint8Array(Buffer.concat(Array.from({length:64}, (_, i) =>
        createHash('sha256').update(`capacity attack ${i}`).digest())));
    await assert.rejects(api.matryoshkaEncode(payload,
        [{canvas:carrier,width:32,height:32,name:'carrier.png'}]), /Layer 1.*Data too large/);
    assert.deepEqual(carrier.getContext().getImageData().data, original);
});

test('header discovery validates cached pixels once per exhaustive search', async () => {
    const api = loadFunctions(names);
    const carrier = canvas(32,32);
    // Alpha/8 is late in channel/depth enumeration, requiring many candidates.
    await api.encode(carrier, new Uint8Array([42]), 'A', 8);
    const original = carrier.getContext;
    let readbacks = 0;
    carrier.getContext = () => {
        const context = original();
        return {...context, getImageData(...args) {
            readbacks++;
            return context.getImageData(...args);
        }};
    };
    assert.equal(api.findStegHeader(carrier).channelStr, 'A');
    assert.equal(readbacks, 1, 'snapshot validation must not copy the whole image for each header candidate');
});
