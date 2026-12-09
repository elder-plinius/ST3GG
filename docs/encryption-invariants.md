# Encryption framing

Packed methods are known, salt is 16 bytes, IV lengths match the method, CBC has
complete padded blocks, and GCM includes its authentication tag. Readers check
every field boundary; writers and direct decryptors enforce the same contract.
Passwords are nonempty strings. The native binding probe uses the active Python
interpreter. Automatic encryption requires AES-GCM; missing AES never silently
selects XOR. Explicit XOR remains unauthenticated legacy obfuscation, preserves
nonempty legacy ciphertext compatibility, supports empty input, and is limited
to 64 KiB because its historical KDF cost scales with payload size.

Regression command: `.venv/bin/python -m pytest tests/test_crypto_invariants.py`.

