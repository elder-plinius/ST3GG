# Lossless browser steganography storage

Canvas backing stores may premultiply transparent colors and lose low bits.
ST3GG retains original RGBA bytes on canvases produced by PNG loading and LSB
encoding. Header/payload extraction reads those bytes. PNG downloads and nested
PNG layers serialize them directly as 8-bit RGBA scanlines with bounded buffers,
zlib compression, chunk lengths, and CRCs. Canvas previews remain visual only.
F5 JPEG output continues to use the JPEG path.

`rememberStegPixels`, `getStegPixels`, and `stegCanvasToPngBlob` implement this
contract. Each cache keeps both the original bytes and a snapshot of the rendered
canvas after writing. Dimension or rendered-pixel changes discard the cache, so
another encoder cannot export a prior LSB message. Header search validates one
pixel snapshot and reuses it across candidates, avoiding repeated full-image
comparison. Callers making an edit that leaves rendered pixels identical must
invalidate `_steggRawPixels` explicitly.

Nested raw PNG layers and filename-prefixed PNG layers both load through
`imageBytesToStegCanvas`, which uses retained raw PNG bytes before falling back to
native decoding for unsupported image variants. Nested encoding rejects unknown
modes/configurations and carrier counts outside 1–11, and delegates prepared
payload capacity checks to the actual encoder. A compressible payload is not
rejected just because its uncompressed size exceeds carrier capacity.

Run `node --test tests/js/*.test.cjs`. Tests simulate a backing store that destroys
transparent color values and confirm encode/export/upload/decode preserves the
payload. An independent Pillow/Python decode checks the generated PNG bytes.
The independent `tests/js/adversarial_nested_storage.test.cjs` regressions also
exercise actual nested decode paths and PVD replacement followed by PNG export.
The tests do not replace interactive testing on real browser implementations.
