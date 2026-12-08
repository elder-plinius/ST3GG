# Enforced invariants

## Configuration

Channels are a nonempty, unique subsequence of R, G, B, A in that order;
this is the only order the wire mask can represent. Bit width is an integer
from 1 through 8 and the offset plus width cannot exceed 8. Seeds fit uint32,
compression is boolean, and strategies must be known. Factories reject typos
and out-of-range values. Public operations revalidate mutable configurations.
Preset lists are returned as copies. Capacity never reports negative usable bits.

Regression command: `.venv/bin/python -m pytest tests/test_config_invariants.py`.
