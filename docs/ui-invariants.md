# Optional UI and nested payloads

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


This component depends on the core codec PR for the validated raw-extraction
API. Empty passwords are checked at the UI boundary, so the encryption-framing
PR is not a prerequisite. Review the UI-only comparison against the core branch;
merge/rebase after the core PR lands.
