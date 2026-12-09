const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const zlib = require('node:zlib');
const html = fs.readFileSync('index.html', 'utf8');

const {loadFunctions, canvas} = require('./load_browser.cjs');
const names = ['rememberStegPixels', 'getStegPixels', 'stegCanvasToPngBlob', 'validateLsbConfig', 'bytesToBits', 'bitsToBytes', 'crc32', 'compress', 'decompress',
    'createHeader', 'parseHeader', 'encode', 'extractRawBits', 'findStegHeader', 'decode',
    'godmodeEncrypt', 'paranoidEncrypt', 'paranoidDecrypt'];


for (let bits = 1; bits <= 8; bits++) {
    test(`roundtrip all channel presets at ${bits} bits`, async () => {
        const api = loadFunctions(names);
        for (const preset of ['R','G','B','A','RG','RB','RA','GB','GA','BA','RGB','RGA','RBA','GBA','RGBA']) {
            const carrier = canvas();
            const data = new Uint8Array([0, 255, 128, 1, 2, 3, 4]);
            await api.encode(carrier, data, preset, bits);
            assert.deepEqual(await api.decode(carrier), data);
        }
    });
}

test('odd-width groups are right-padded', () => {
    const api = loadFunctions(names);
    assert.deepEqual(Array.from(api.bytesToBits(new Uint8Array([255]), 3)), [7, 7, 6]);
});

test('failed compression is described truthfully', async () => {
    const api = loadFunctions(names);
    api.compress = async () => {throw Error('unavailable');};
    const carrier = canvas();
    const data = new Uint8Array([42]);
    await api.encode(carrier, data, 'RGB', 1);
    assert.equal(api.findStegHeader(carrier).header.compressed, false);
    assert.deepEqual(await api.decode(carrier), data);
});

test('malformed headers and unsupported formats are rejected', () => {
    const api = loadFunctions(names);
    for (const [offset, value] of [[4,0], [4,4], [5,0], [5,16], [6,0], [6,9], [7,8],
                                  [8,6], [8,16], [13,1], [28,1]]) {
        const header = api.createHeader(1, 1, 0, [0], 1, false);
        header[offset] = value;
        assert.equal(api.parseHeader(header), null);
    }
    const header = api.createHeader(0x80000000, 0x80000000, 0x80000000, [0], 1, false);
    assert.equal(api.parseHeader(header).payloadLength, 0x80000000);
    assert.equal(api.parseHeader(header).crc, 0x80000000);
});

test('CRC and original length are mandatory', async () => {
    const api = loadFunctions(names);
    const original = api.createHeader;
    for (const field of ['crc', 'length']) {
        const carrier = canvas();
        api.compress = async () => {throw Error('unavailable');};
        api.createHeader = (...args) => {
            const header = original(...args);
            const view = new DataView(header.buffer);
            const offset = field === 'crc' ? 24 : 20;
            view.setUint32(offset, view.getUint32(offset) + 1);
            return header;
        };
        await api.encode(carrier, new Uint8Array([42]), 'RGB', 1);
        await assert.rejects(api.decode(carrier));
    }
});

test('output and decompression limits reject oversized data', async () => {
    const api = loadFunctions(names);
    const carrier = canvas();
    await api.encode(carrier, new Uint8Array(1000), 'RGB', 1);
    await assert.rejects(api.decode(carrier, null, null, {maxOutputBytes: 999}), /limit/);
    await assert.rejects(api.decompress(new Uint8Array(zlib.deflateSync(Buffer.alloc(100000))), 1), /limit/);
    await assert.rejects(api.decompress(new Uint8Array([1,2,3])));
});

test('constant single-channel prefixes remain extractable', () => {
    const api = loadFunctions(names);
    const carrier = canvas();
    const pixels = carrier.getContext().getImageData().data;
    pixels[200 * 4] = 254;
    const raw = api.extractRawBits(carrier, [0], 1, 32);
    assert.equal(raw.length, 32);
    assert.equal(raw[25], 0x7f);
});

test('invalid browser configurations and empty keys fail', async () => {
    const api = loadFunctions(names);
    for (const bits of [0, 9, 1.5]) await assert.rejects(api.encode(canvas(), new Uint8Array(), 'RGB', bits));
    await assert.rejects(api.encode(canvas(), new Uint8Array(), 'oops', 1));
    await assert.rejects(api.godmodeEncrypt(new Uint8Array([42]), ''));
    await assert.rejects(api.paranoidEncrypt(new Uint8Array([42]), ''));
    await assert.rejects(api.paranoidDecrypt(new Uint8Array(43), 'password'), /Truncated/);
});


test('Python v3 sequential/interleaved layouts and offsets decode in JavaScript', async () => {
    const {execFileSync} = require('node:child_process');
    const python = process.env.PYTHON || (fs.existsSync('.venv/bin/python') ? '.venv/bin/python' : 'python3');
    const program = `
import json
import numpy as np
from PIL import Image
from steg_core import create_config, encode
fixtures=[]
for strategy in ('sequential', 'interleaved'):
    for bits,offset in ((1,7),(3,5),(5,0),(7,1)):
        cfg=create_config('GB',bits,False,strategy,offset)
        image=encode(Image.new('RGBA',(24,24)),b'cross-language',cfg)
        fixtures.append(np.array(image).reshape(-1).tolist())
print(json.dumps(fixtures))
`;
    const fixtures = JSON.parse(execFileSync(python, ['-c', program], {encoding: 'utf8'}));
    const api = loadFunctions(names);
    for (const pixels of fixtures) {
        const carrier = canvas(24, 24);
        carrier.getContext().getImageData().data.set(pixels);
        assert.equal(new TextDecoder().decode(await api.decode(carrier)), 'cross-language');
    }
});


test('raw byte preservation survives a canvas that destroys transparent color bits', async () => {
    const api = loadFunctions([...names, 'readPngChunks', 'parsePngToPixels', 'pngBytesToCanvas']);
    let stored = new Uint8Array(32 * 32 * 4).fill(201);
    const carrier = {width:32, height:32, getContext() {return {
        getImageData() {return {data: stored.slice()};},
        putImageData(image) { stored = image.data.map((value, i) => i % 4 === 3 ? value : 0); }
    };}};
    const secret = new TextEncoder().encode('transparent color payload');
    await api.encode(carrier, secret, 'RGBA', 3);
    assert.deepEqual(await api.decode(carrier), secret);
    const blob = await api.stegCanvasToPngBlob(carrier);
    const parsed = await api.parsePngToPixels(new Uint8Array(await blob.arrayBuffer()));
    assert.deepEqual(parsed.pixels, api.getStegPixels(carrier));
    // A simulated canvas upload also corrupts putImageData: the raw PNG bytes
    // retained by pngBytesToCanvas must still drive extraction.
    api.document = {createElement() {return {width:0,height:0,getContext() {return {
        createImageData(width,height) {return {data:new Uint8Array(width*height*4)};},
        putImageData() {}, getImageData() {return {data:new Uint8Array(32*32*4)};}
    };}};}};
    const reloaded = await api.pngBytesToCanvas(new Uint8Array(await blob.arrayBuffer()));
    assert.deepEqual(await api.decode(reloaded), secret);
});


test('all inline browser scripts remain syntactically valid', () => {
    for (const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
        new vm.Script(match[1]);
    }
});


test('browser PNG output decodes with Pillow and the independent Python codec', async () => {
    const {execFileSync} = require('node:child_process');
    const python = process.env.PYTHON || (fs.existsSync('.venv/bin/python') ? '.venv/bin/python' : 'python3');
    const api = loadFunctions(names);
    const carrier = canvas();
    const payload = new TextEncoder().encode('PNG export interoperability');
    await api.encode(carrier, payload, 'RGBA', 3);
    const blob = await api.stegCanvasToPngBlob(carrier);
    const output = execFileSync(python, ['-c',
        'import io,sys; from PIL import Image; from steg_core import decode; image=Image.open(io.BytesIO(sys.stdin.buffer.read())); print(decode(image).decode())'],
        {input: Buffer.from(await blob.arrayBuffer()), encoding:'utf8'});
    assert.equal(output.trim(), 'PNG export interoperability');
});
