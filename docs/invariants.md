# Enforced invariants

## Configuration

Channels are a nonempty, unique subsequence of R, G, B, A in that order;
this is the only order the wire mask can represent. Bit width is an integer
from 1 through 8 and the offset plus width cannot exceed 8. Seeds fit uint32,
compression is boolean, and strategies must be known. Factories reject typos
and out-of-range values. Public operations revalidate mutable configurations.
Preset lists are returned as copies. Capacity never reports negative usable bits.

Regression command: `.venv/bin/python -m pytest tests/test_config_invariants.py`.

## Header and extraction

Only implemented format versions are accepted. Reserved bytes must be zero,
lengths and CRC must fit uint32, and uncompressed lengths must agree. Header
lengths cannot allocate extraction buffers beyond carrier capacity. Extraction
requires a real RGBA byte array and cannot invent zero-filled missing units.
An explicit decode layout must match the stored layout; the stored compression flag always controls decompression.

Decode defaults to a 64 MiB output limit, configurable with `max_output_bytes`.
Decompression is limited to the declared original length plus one byte and
requires exactly one complete stream with no trailing data. Length and stream
checks apply even when CRC verification is disabled.

Regression command: `.venv/bin/python -m pytest tests/test_header_invariants.py`.

## Recoverable layout

Sequential/interleaved writers retain the existing v3 byte layout. Spread and
randomized writers use v4: a header is interleaved in the first
`ceil(256 / bits_per_pixel)` pixels, and the payload alone uses the selected
strategy in the remaining pixels. Header and payload each pad their final unit
on the right with zero bits. Capacity includes the rounded bootstrap reservation.
The 32-byte header fields otherwise retain the v3 layout: config occupies bytes
5–12 (including seed at 9–12), reserved bytes are 13–15 and 28–31. Historical
v3 spread/randomized files used a length-dependent header traversal and are not
reliably discoverable; this change does not claim to recover those files.

Auto detection searches all 15 channel masks, all valid widths/offsets, and both
v3 traversals; it checks stored parameters against the traversal that found them.
The complete stored configuration is retained during decode. Randomized seed 0
is meaningful, and an omitted seed is stored as 42. Password-derived header magic
is supported by `encode`, `decode`, and `detect_encoding` (header concealment is
separate from payload encryption). Unknown versions remain rejected.

Regression command: `.venv/bin/python -m pytest tests/test_roundtrip_invariants.py`.

## Batch isolation

Every payload must have one configuration. Batch configurations must occupy
disjoint channel/bit planes, including headers; overlap is rejected before any
encoding, regardless of strategy or payload size. Disjoint offsets in the same
channel are supported and remain independently decodable.

Regression command: `.venv/bin/python -m pytest tests/test_batch_invariants.py`.

## Encryption framing

Packed methods are known, salt is 16 bytes, IV lengths match the method, CBC has
complete padded blocks, and GCM includes its authentication tag. Readers check
every field boundary; writers and direct decryptors enforce the same contract.
Passwords are nonempty strings. The native binding probe uses the active Python
interpreter. Automatic encryption requires AES-GCM; missing AES never silently
selects XOR. Explicit XOR remains unauthenticated legacy obfuscation, preserves
nonempty legacy ciphertext compatibility, supports empty input, and is limited
to 64 KiB because its historical KDF cost scales with payload size.

Regression command: `.venv/bin/python -m pytest tests/test_crypto_invariants.py`.

## PNG framing and metadata

Mutation and analysis share a structural PNG parser: complete bounded chunks,
valid type letters, one initial valid IHDR, legal palette/IDAT order, at least one
IDAT, and an empty terminal IEND. Mutators require CRC integrity; forensic
analysis preserves CRC diagnostics and marks the file invalid. Trailing data is
preserved and cannot impersonate IEND. Custom metadata chunks must be ancillary
and private, with an uppercase reserved third letter.

Keywords obey PNG's 1–79-byte Latin-1 rules. Text is NUL-free and at most 1 MiB;
UTF-8 international fields and compression headers are validated. Compressed
zTXt/iTXt must be a single complete bounded stream; compressed iTXt is actually
inflated. PIL metadata writes follow the same text contract. This validates
framing and metadata, not the decompressed IDAT pixel stream.

Regression command: `.venv/bin/python -m pytest tests/test_png_invariants.py`.

## CLI contracts

The documented Typer commands `encode`, `decode`, and `info` are registered
explicitly; historical `*-cmd` spellings remain hidden aliases. Both CLIs require
exactly one payload source and allow an explicitly empty text payload. Prepared
compressed/encrypted payload size is checked by the engine. An explicitly
requested encryption/decryption operation cannot be skipped when its module is
unavailable. Seed zero survives CLI parsing. JSON metadata requires an object of
string values, filename generation counts are bounded to 1–1000, and reported
PNG text chunk types match the bytes written.
The `analyze` command reads the actual core result schema, including the
channel-level chi-square indicator, in both normal and full modes.

Regression command: `.venv/bin/python -m pytest tests/test_cli_invariants.py`.

## Browser LSB engine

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

## Analysis results and parser limits

Tool-reported errors/invalid files cannot become successful registry results or
zero-exit CLI operations. Bit-plane indices and LSB widths are bounded. GZip
optional fields must fit, terminate, and use valid flags/method/header CRC. SQLite
analysis opens a temporary database read-only, quotes identifiers, bounds cell
size when supported, and closes/removes temporary resources on failures. ZIP
member reads are capped at 16 MiB and nested text previews are streamed.

PNG appended-data detection requires a real structurally valid IEND. Filter
analysis uses packed scanline widths (including 1/2/4-bit images), rejects Adam7,
bounds inflation to the exact scanline size and 64 MiB, and validates filters.
The format-specific `png_extract_lsb` entry point independently validates integer
width 1–8 and nonempty, unique RGBA channel selections before processing pixels.
Raw channel orders such as BGR remain available; no serialized mask is involved.

Regression command: `.venv/bin/python -m pytest tests/test_analysis_invariants.py tests/test_cli_invariants.py`.

## Optional UI and nested payloads

NiceGUI raw extraction delegates to the validated core and cannot allocate a
requested-length zero-filled buffer beyond available pixels. Raw extraction
returns complete bytes only, honors bit offsets and seed zero, and smart scans
apply their requested byte limit to header decoding too. Nested capacity uses
the core calculation and actual prepared payload. Recursion/carrier depth is
bounded to 11. Known outer image layers skip decryption; a failed decryption of
the inner payload becomes an error instead of downloadable ciphertext labeled
as success. Checked encryption in TUI/Streamlit requires a nonempty password.

UI regression tests execute the unchanged product function/branch AST with
explicit framework dependencies, without importing modules that start UI
servers. They cover backend behavior, not GUI rendering or interaction.

Regression command: `.venv/bin/python -m pytest tests/test_ui_invariants.py`.

## Generated filenames

Template names must exist, custom templates must be supplied, random fields
contain 1–64 digits, extensions contain only a dot plus alphanumerics, and the
result fits the 255-byte component limit. A requested extension cannot introduce
a directory separator; huge random fields fail before allocating their output.

Regression command: `.venv/bin/python -m pytest tests/test_filename_invariants.py`.

## Rechecking and scope

Install the test environment with
`uv pip install --python .venv/bin/python -e '.[crypto]' -r requirements-test.txt`.
Run `.venv/bin/python -m pytest -q`, `node --test tests/js/*.test.cjs`, and
`.venv/bin/python scripts/verify_invariants.py --mutation-check`.
`pytest.ini` selects the regression directory plus the existing nested tests;
`test_examples.py` and `test_comprehensive.py` are standalone scripts with module
side effects and are run separately after regenerating their missing fixtures.
CI runs the regression suite and mutation checks on Python 3.11 and 3.13.

The project-local `.agents/skills/verify-steg-roundtrip/SKILL.md` records covered
functions, bounds, setup, mutation counterexamples, and the last confirmed
product commit. Generated tests exercise real code; this is not a mathematical
proof or a guarantee that every possible invariant has been discovered. The
review prioritizes codec/storage contracts, framing, extraction/decompression
bounds, metadata, CLI behavior, and optional UI backend logic. Heuristic
steganography detection accuracy, third-party F5/JPEG internals, external model
services, complete media specifications, and actual GUI rendering are not proven
by these checks. Python 3.9/3.10 runtime compatibility is not covered by the
pinned Python 3.11+ verification environment.

The [independent adversarial layer](adversarial-verification.md) runs only after
the existing end-to-end/regression CI matrix passes. It covers public analysis
validation bypasses, actual CLI schema consumption, nested PNG transparency,
prepared nested capacity, stale pixel caches after PVD replacement, invalid nested
arguments, and one-readback-per-header-search performance. Its independently
written cases supplement the generated and mutation checks.
