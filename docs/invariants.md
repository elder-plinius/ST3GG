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
