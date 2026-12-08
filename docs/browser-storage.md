# Lossless browser steganography storage

Canvas backing stores may premultiply transparent colors and lose low bits.
ST3GG retains original RGBA bytes on canvases produced by PNG loading and LSB
encoding. Header/payload extraction reads those bytes. PNG downloads and nested
PNG layers serialize them directly as 8-bit RGBA scanlines with bounded buffers,
zlib compression, chunk lengths, and CRCs. Canvas previews remain visual only.
F5 JPEG output continues to use the JPEG path.

`getStegPixels` and `stegCanvasToPngBlob` implement this contract. Code that edits
a canvas after LSB encoding must invalidate `_steggRawPixels`, or re-encode before
exporting it. Existing stored buffers are dimension-checked before use.

Run `node --test tests/js/*.test.cjs`. Tests simulate a backing store that destroys
transparent color values and confirm encode/export/upload/decode preserves the
payload. An independent Pillow/Python decode checks the generated PNG bytes.
The tests do not replace interactive testing on real browser implementations.
