const {test} = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const {loadFunctions} = require('./load_browser.cjs');
const api = loadFunctions(['crc32', 'decompress', 'readPngChunks', 'parsePngToPixels']);

function chunk(kind, data) {
    const result = Buffer.alloc(data.length + 12);
    result.writeUInt32BE(data.length);
    result.write(kind, 4);
    result.set(data, 8);
    result.writeUInt32BE(api.crc32(result.subarray(4, -4)), result.length-4);
    return result;
}
function png({width = 1, height = 1, color = 6, depth = 8, interlace = 0,
              raw = Buffer.from([0, 81, 152, 201, 233]), extra = Buffer.alloc(0)} = {}) {
    const header = Buffer.alloc(13);
    header.writeUInt32BE(width); header.writeUInt32BE(height, 4);
    header[8] = depth; header[9] = color; header[12] = interlace;
    return new Uint8Array(Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),
        chunk('IHDR', header), extra, chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}

test('raw RGBA PNG retains exact channels and alpha', async () => {
    const parsed = await api.parsePngToPixels(png());
    assert.equal(parsed.width, 1);
    assert.deepEqual(Array.from(parsed.pixels), [81, 152, 201, 233]);
});

for (const [name, data] of [
    ['indexed', png({color:3, extra:chunk('PLTE', Buffer.from([0,0,0]))})],
    ['16 bit', png({depth:16})], ['interlaced', png({interlace:1})],
    ['transparency key', png({color:2, extra:chunk('tRNS', Buffer.alloc(6))})],
    ['huge dimensions', png({width:0x7fffffff})],
    ['invalid filter', png({raw:Buffer.from([5,81,152,201,233])})],
    ['extra pixel bytes', png({raw:Buffer.from([0,81,152,201,233,0])})],
    ['truncated pixel stream', png({raw:Buffer.from([0,81])})],
]) test(`${name} cannot be silently interpreted as RGBA`, async () => {
    assert.equal(await api.parsePngToPixels(data), null);
});

test('signature, CRC, lengths, ordering and IEND are mandatory', async () => {
    const original = png();
    const crc = original.slice(); crc[29] ^= 1;
    const signature = original.slice(); signature[7] = 0;
    const hugeChunk = original.slice(); hugeChunk.fill(255, 8, 12);
    const duplicateHeader = Buffer.concat([original.subarray(0,33), original.subarray(8)]);
    for (const data of [crc, signature, hugeChunk, original.slice(0,-1), original.slice(0,-12), duplicateHeader]) {
        assert.equal(await api.parsePngToPixels(new Uint8Array(data)), null);
    }
});

test('chunk traversal stops at real IEND and allows forensic trailing bytes', () => {
    const bytes = new Uint8Array(Buffer.concat([png(), Buffer.from('IEND false marker')]));
    const frames = api.readPngChunks(bytes);
    assert.equal(frames.length, 3);
    assert.equal(frames[2].type, 'IEND');
});
