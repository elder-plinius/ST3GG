import io
import json
from pathlib import Path

import pytest
from PIL import Image
from typer.testing import CliRunner

import cli
import stegg_cli
from steg_core import decode, encode, create_config
from injector import read_png_chunks


@pytest.fixture
def carrier(tmp_path):
    path = tmp_path / 'carrier.png'
    Image.new('RGB', (32, 32)).save(path)
    return path


def run_agent(monkeypatch, capsys, *args):
    monkeypatch.setattr('sys.argv', ['stegg-cli', *map(str, args)])
    status = 0
    try:
        stegg_cli.main()
    except SystemExit as exc:
        status = exc.code
    captured = capsys.readouterr()
    return status, json.loads(captured.out) if captured.out else None


def test_agent_rejects_multiple_payload_sources(carrier, monkeypatch, capsys):
    status, _ = run_agent(monkeypatch, capsys, 'encode', '-i', carrier, '-t', 'hello', '-f', carrier)
    assert status == 2


def test_agent_accepts_empty_text(carrier, monkeypatch, capsys, tmp_path):
    output = tmp_path / 'result.png'
    status, result = run_agent(monkeypatch, capsys, 'encode', '-i', carrier, '-t', '', '-o', output)
    assert status == 0
    assert decode(Image.open(output)) == b''
    status, result = run_agent(monkeypatch, capsys, 'decode', '-i', output)
    assert status == 0 and result['text'] == ''


def test_agent_preserves_explicit_zero_seed(carrier, monkeypatch, capsys, tmp_path):
    output = tmp_path / 'result.png'
    seen = []
    def capture(image, payload, config, path):
        seen.append(config.seed)
        image.save(path, 'PNG')
    monkeypatch.setattr(stegg_cli, 'encode', capture)
    status, _ = run_agent(monkeypatch, capsys, 'encode', '-i', carrier, '-t', 'payload',
                          '-o', output, '--strategy', 'randomized', '--seed', '0')
    assert status == 0 and seen == [0]


def test_agent_capacity_uses_prepared_payload(carrier, monkeypatch, capsys, tmp_path):
    output = tmp_path / 'result.png'
    status, _ = run_agent(monkeypatch, capsys, 'encode', '-i', carrier, '-t', 'a' * 5000, '-o', output)
    assert status == 0
    assert decode(Image.open(output)) == b'a' * 5000


def test_agent_cannot_silently_skip_encryption(carrier, monkeypatch, capsys, tmp_path):
    monkeypatch.setattr(stegg_cli, 'encrypt', None)
    output = tmp_path / 'encrypted.png'
    status, result = run_agent(monkeypatch, capsys, 'encode', '-i', carrier, '-t', 'secret',
                               '-o', output, '--password', 'password')
    assert status == 1 and 'unavailable' in result['error']
    assert not output.exists()


def test_agent_cannot_silently_skip_decryption(carrier, monkeypatch, capsys):
    encode(Image.open(carrier), b'ciphertext', create_config(), str(carrier))
    monkeypatch.setattr(stegg_cli, 'decrypt', None)
    status, result = run_agent(monkeypatch, capsys, 'decode', '-i', carrier, '--password', 'password')
    assert status == 1 and 'unavailable' in result['error']


@pytest.mark.parametrize('kind,flags,expected', [('zTXt', [], 'zTXt'), ('tEXt', ['--compressed'], 'zTXt')])
def test_requested_chunk_type_matches_written_chunk(carrier, monkeypatch, capsys, tmp_path, kind, flags, expected):
    output = tmp_path / 'metadata.png'
    status, result = run_agent(monkeypatch, capsys, 'inject-chunk', '-i', carrier, '-o', output,
                               '--type', kind, '--text', 'hello', *flags)
    assert status == 0
    assert result['chunk_type'] == expected
    assert expected in [chunk['type'] for chunk in read_png_chunks(output.read_bytes())]


@pytest.mark.parametrize('fields', ['[]', 'null', '42', '{"Comment": 1}'])
def test_custom_fields_require_string_mapping(carrier, monkeypatch, capsys, tmp_path, fields):
    output = tmp_path / 'metadata.png'
    status, result = run_agent(monkeypatch, capsys, 'inject-exif', '-i', carrier, '-o', output,
                               '--custom-fields', fields)
    assert status == 1 and not output.exists()


def test_typer_checks_exclusive_payload_sources(carrier):
    result = CliRunner().invoke(cli.app, ['encode', '-i', str(carrier), '-t', 'hello', '-f', str(carrier)])
    assert result.exit_code == 1
    assert 'exactly one' in result.stdout


def test_typer_accepts_compressible_payload_above_raw_capacity(carrier, tmp_path):
    output = tmp_path / 'out.png'
    result = CliRunner().invoke(cli.app, ['encode', '-i', str(carrier), '-t', 'a' * 5000,
                                               '-o', str(output), '--quiet'])
    assert result.exit_code == 0, result.stdout
    assert decode(Image.open(output)) == b'a' * 5000


@pytest.mark.parametrize('count', ['0', '-1', '1001'])
def test_generated_filename_count_is_bounded(monkeypatch, capsys, count):
    status, result = run_agent(monkeypatch, capsys, 'inject-name', '--count', count)
    assert status == 1 and '--count' in result['error']


def test_documented_and_legacy_typer_commands_exist():
    for name in ('encode', 'decode', 'info', 'encode-cmd', 'decode-cmd', 'info-cmd'):
        assert CliRunner().invoke(cli.app, [name, '--help']).exit_code == 0


def test_analysis_tool_failure_sets_nonzero_exit(carrier, monkeypatch, capsys):
    status, result = run_agent(monkeypatch, capsys, 'analysis-tool', carrier, 'unknown_action')
    assert status == 1 and not result['success']
