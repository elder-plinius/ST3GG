import runpy
import sys
from dataclasses import replace
from pathlib import Path
from types import SimpleNamespace

import pytest
import crypto


@pytest.mark.parametrize('raw', [b'', b'\x02', b'\x02\x10', b'\x00\x00\x00',
                                b'\x02\x10' + b's' * 16,
                                b'\x02\x10' + b's' * 16 + b'\x0cshort'])
def test_truncated_or_unknown_packed_header(raw):
    with pytest.raises(ValueError):
        crypto.unpack_payload(raw)


@pytest.mark.parametrize('payload', [
    crypto.EncryptedPayload(b'', b'', b's'*16, 'oops'),
    crypto.EncryptedPayload(b'', b'', b'', 'xor'),
    crypto.EncryptedPayload(b'', b'x', b's'*16, 'xor'),
    crypto.EncryptedPayload(b'x'*65537, b'', b's'*16, 'xor'),
    crypto.EncryptedPayload(b'x'*15, b'i'*12, b's'*16, 'aes-256-gcm'),
    crypto.EncryptedPayload(b'x'*16, b'i'*16, b's'*16, 'aes-256-gcm'),
    crypto.EncryptedPayload(b'x'*15, b'i'*16, b's'*16, 'aes-256-cbc'),
    crypto.EncryptedPayload(b'', b'i'*16, b's'*16, 'aes-256-cbc'),
])
def test_invalid_payload_rejected_on_pack_and_direct_decrypt(payload):
    with pytest.raises(ValueError):
        crypto.pack_payload(payload)
    fn = {'xor': crypto.decrypt_xor, 'aes-256-cbc': crypto.decrypt_aes_cbc,
          'aes-256-gcm': crypto.decrypt_aes_gcm}.get(payload.method)
    if fn:
        with pytest.raises(ValueError):
            fn(payload, 'password')


@pytest.mark.parametrize('password', ['', None, b'password'])
def test_nonempty_password_required(password):
    with pytest.raises(ValueError):
        crypto.encrypt(b'hello', password, 'xor')


def test_auto_encryption_cannot_silently_downgrade(monkeypatch):
    monkeypatch.setattr(crypto, 'HAS_CRYPTO', False)
    with pytest.raises(RuntimeError, match='requires cryptography'):
        crypto.encrypt(b'hello', 'password')
    assert crypto.crypto_status()['recommended'] is None


@pytest.mark.parametrize('method', ['xor', 'aes-gcm', 'aes-cbc'])
@pytest.mark.parametrize('data', [b'', b'hello'])
def test_empty_and_nonempty_roundtrips(method, data):
    if method != 'xor' and not crypto.HAS_CRYPTO:
        pytest.skip('cryptography unavailable')
    assert crypto.decrypt(crypto.encrypt(data, 'password', method), 'password') == data


@pytest.mark.skipif(not crypto.HAS_CRYPTO, reason='cryptography unavailable')
def test_authenticated_payload_rejects_corruption_and_wrong_password():
    packed = crypto.encrypt(b'hello', 'password', 'aes-gcm')
    for value, password in [(packed, 'wrong'), (packed[:-1] + bytes([packed[-1] ^ 1]), 'password')]:
        with pytest.raises(Exception):
            crypto.decrypt(value, password)


def test_crypto_probe_uses_current_interpreter(monkeypatch):
    seen = []
    def probe(argv, **kwargs):
        seen.append(argv)
        return SimpleNamespace(returncode=0)
    monkeypatch.setattr('subprocess.run', probe)
    runpy.run_path(str(Path(crypto.__file__)))
    assert seen[0][0] == sys.executable


def test_direct_decryptor_cannot_use_another_method():
    payload = crypto.EncryptedPayload(b'', b'', b's'*16, 'xor')
    with pytest.raises(ValueError, match='does not match'):
        crypto.decrypt_aes_gcm(payload, 'password')
