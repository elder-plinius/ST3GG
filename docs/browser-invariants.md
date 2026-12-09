# Browser codec invariants

The browser's actual functions are executed under Node, including all 120
channel/bit combinations and Python-to-JavaScript v3 interoperability. Odd-width
units are right-padded, compression flags describe actual bytes, unsigned header
fields stay unsigned, and malformed/unsupported headers are rejected. Decode
requires capacity, complete bytes, bounded successful decompression, exact length,
and matching CRC. Sequential v3 traversal and bit offsets are honored. Raw scans
preserve constant prefixes rather than discarding plausible data after sampling
100 pixels. Empty encryption keys and truncated AES-GCM framing are rejected.

The browser supports v3 sequential/interleaved files. Python v4 distributed files
are rejected explicitly; this does not introduce a second implementation of
NumPy's randomized traversal. Node tests exercise algorithms with a canvas test
double; they do not validate a browser's pixel premultiplication/rendering.

Regression command: `node --test tests/js/browser_core.test.cjs`.

## Browser raw PNG reader

Raw PNG interpretation validates signature, chunk boundaries, CRC, IHDR fields,
palette/IDAT ordering, and IEND before interpreting pixels. Dimensions and
inflated bytes are bounded to 64 MiB, scanline length must be exact, and filters
must be 0–4. Palette, 16-bit, interlaced, and tRNS images return `null` for the
native decoder path rather than returning incorrect raw pixels.

Regression command: `node --test tests/js/browser_png.test.cjs`.


After the browser regressions, run `node --test tests/js/adversarial_*.test.cjs`.
The independent cases exercise both nested PNG loading paths, prepared capacity,
real PVD replacement followed by export, invalid nested arguments, and one native
readback per exhaustive header search. These are algorithm/canvas-double tests,
not real-browser rendering verification or a formal proof.
