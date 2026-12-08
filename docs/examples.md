# Example fixtures

Run `python examples/generate_examples.py` before the standalone legacy
`test_comprehensive.py` and `test_examples.py` scripts: the source checkout omits
some generated binary examples. Generate in a scratch checkout to avoid changing
tracked example files.

Filesystem extended attributes are optional. The generator checks whether Python
exposes `os.setxattr` before using it, and also handles unsupported filesystems.
The remaining examples can therefore be generated on macOS Python builds that
lack this API. This does not claim extended attributes were added on those hosts.

Regression: `python -m pytest tests/test_example_platform_invariants.py`.

The legacy DNS PCAP scan must advance by the complete packet record on every
iteration and reject packet lengths beyond the input. Its regression executes
the real loop in a subprocess with a two-second timeout; the historical missing
advance otherwise caused unbounded memory growth. The legacy xattr check reports
an unavailable API as a warning, consistent with the optional generator feature.

Regressions: `python -m pytest tests/test_legacy_progress_invariants.py tests/test_example_platform_invariants.py`.
