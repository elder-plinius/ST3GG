# CLI contracts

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


The zero-seed CLI regression captures the exact configuration passed to the
engine; the separate core PR repairs randomized storage traversal. This keeps
CLI boundary verification independent of a new wire format. The empty payload
case still performs an actual encode/decode round trip.
