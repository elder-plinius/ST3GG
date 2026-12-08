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
An explicit decode configuration must match the stored configuration.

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
