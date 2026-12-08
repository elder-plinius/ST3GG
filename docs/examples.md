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
