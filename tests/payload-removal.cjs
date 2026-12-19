const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('../polyglot-core.js');
global.window = global;
global.PolyWorkspace = { options: node => node.settings.options };
require('../polyglot-payloads.js');
const C = PolyCore;
const P = PolyPayloads;
const text = value => new TextEncoder().encode(value);
const step = (keyword, payload) => ({ method: 'PNGCHUNK', payload, options: { chunkType: 'tEXt', keyword } });
const file = (name, bytes) => ({ name, kind: 'file', bytes });
const validateImage = async () => {};
const adapter = P.adapter({ validateImage });

(async () => {
    const blank = new Uint8Array(fs.readFileSync(path.join(__dirname, '../assets/polyglot/previews/leaf.png')));
    const originalStep = step('Original', 'An existing carrier note');
    const removed = step('Removed', 'A payload added during this session');
    const { bytes: carrier } = await adapter.encode({ image: blank, payloadSteps: [originalStep] });
    const inner = await C.writeZip([file('inner.txt', text('Keep inner files'))], carrier);
    const outer = await C.writeZip([file('child.png', inner), file('root.txt', text('Keep outer files'))], carrier);
    const root = await C.open(outer, 'parent.png', validateImage);
    const child = root.entries[0].child;
    const edit = steps => {
        for (const node of [root, child]) { node.payloadSteps = steps; node.imageDirty = true; C.dirty(node); }
    };
    edit([removed]);
    const withPayload = await C.open(await C.build(root, adapter), 'parent.png', validateImage);
    for (const node of [withPayload, withPayload.entries[0].child]) {
        assert.deepEqual(await P.decodeStep(removed, node.image), text(removed.payload));
    }
    edit([]);
    const rebuilt = await C.open(await C.build(root, adapter), 'parent.png', validateImage);
    for (const node of [rebuilt, rebuilt.entries[0].child]) {
        assert.deepEqual(node.image, carrier);
        await assert.rejects(P.decodeStep(removed, node.image), /No tEXt payload/);
        assert.deepEqual(await P.decodeStep(originalStep, node.image), text(originalStep.payload));
    }
    assert.deepEqual(rebuilt.entries[1].bytes, text('Keep outer files'));
    assert.deepEqual(rebuilt.entries[0].child.entries[0].bytes, text('Keep inner files'));
    console.log('PASS: exported root and child carriers lose the removed payload and retain their original bytes and ZIP files.');
})().catch(error => { console.error(error); process.exitCode = 1; });
