import io
import sqlite3
import struct
import tempfile
import zlib
from pathlib import Path

import pytest
from PIL import Image

from analysis_tools import (AnalysisToolRegistry, extract_bit_plane, extract_lsb,
                            gzip_decode, sqlite_decode, png_filter_analysis,
                            png_detect_appended_data, zip_decode)
from injector import _make_chunk
from png_chunks import parse_png_chunks


@pytest.mark.parametrize('bit', [-1, 8, True, 1.5])
def test_invalid_bit_planes(bit):
    with pytest.raises(ValueError):
        extract_bit_plane(b'\xff', bit)


@pytest.mark.parametrize('bits', [-1, 0, 9, True])
def test_invalid_lsb_width(bits):
    with pytest.raises(ValueError):
        extract_lsb(b'\xff', bits)


def test_registry_does_not_label_errors_successful():
    registry = AnalysisToolRegistry()
    for result in ({'error': 'bad file'}, {'valid': False}):
        registry.register('failure', lambda data: result)
        assert not registry.execute('failure', b'').success


@pytest.mark.parametrize('options', [b'\x04', b'\x08unterminated', b'\x10unterminated',
                                    b'\x02', b'\x20', b'\x04\x10\x00short'])
def test_truncated_gzip_optional_fields(options):
    data = b'\x1f\x8b\x08' + options[:1] + bytes(6) + options[1:]
    result = gzip_decode(data)
    assert not result['found'] and result['error']


def test_sqlite_quoted_identifiers_and_cleanup(tmp_path, monkeypatch):
    database = tmp_path / 'original.db'
    with sqlite3.connect(database) as conn:
        conn.execute('CREATE TABLE "hidden""table" (message TEXT)')
        conn.execute('INSERT INTO "hidden""table" VALUES (?)', ('secret',))
    result = sqlite_decode(database.read_bytes())
    assert result['found'] and 'secret' in result['findings'][0]
    directories = []
    original = tempfile.TemporaryDirectory
    def temporary(*args, **kwargs):
        result = original(*args, **kwargs)
        directories.append(result.name)
        return result
    monkeypatch.setattr(tempfile, 'TemporaryDirectory', temporary)
    assert 'error' in sqlite_decode(b'not a database')
    assert directories and all(not Path(path).exists() for path in directories)


def make_scanlines(width=1, height=1, depth=8, color=6, raw=b'\x00\x00\x00\x00\xff', interlace=0):
    header = struct.pack('>IIBBBBB', width, height, depth, color, 0, 0, interlace)
    return (b'\x89PNG\r\n\x1a\n' + _make_chunk(b'IHDR', header)
            + _make_chunk(b'IDAT', zlib.compress(raw)) + _make_chunk(b'IEND', b''))


def test_filter_analysis_uses_packed_row_width():
    result = png_filter_analysis(make_scanlines(width=9, height=2, depth=1, color=0,
                                              raw=b'\x00\x00\x00\x01\x00\x00'))
    assert result['row_count'] == 2
    assert result['filter_distribution'] == {'None': 1, 'Sub': 1}


@pytest.mark.parametrize('kwargs', [{'interlace': 1}, {'raw': b'\x05\x00\x00\x00\xff'},
                                   {'raw': b'\x00'}, {'raw': bytes(100000)},
                                   {'width': 2**31-1}])
def test_filter_analysis_rejects_unsupported_or_invalid_scanlines(kwargs):
    result = png_filter_analysis(make_scanlines(**kwargs))
    assert result.get('error') and not result.get('found')


def test_appended_data_requires_a_structurally_valid_iend():
    raw = make_scanlines()
    invalid = raw[:-12] + _make_chunk(b'IEND', b'not empty') + b'trailing'
    assert png_detect_appended_data(invalid).get('error')
    result = png_detect_appended_data(raw + b'secret')
    assert result['found'] and result['appended_size'] == 6


def test_nested_zip_reads_are_bounded(monkeypatch):
    import zipfile
    data = io.BytesIO()
    with zipfile.ZipFile(data, 'w') as archive:
        archive.writestr('secret.txt', 'secret')
    original = zipfile.ZipFile.getinfo
    def info(self, name):
        result = original(self, name)
        result.file_size = 16 * 1024 * 1024 + 1
        return result
    monkeypatch.setattr(zipfile.ZipFile, 'getinfo', info)
    assert 'limit' in zip_decode(data.getvalue())['error']


def test_archive_readers_close_and_preserve_plain_and_nested_findings(monkeypatch):
    import zipfile
    inner_data = io.BytesIO()
    with zipfile.ZipFile(inner_data, 'w') as inner:
        inner.writestr('message.txt', 'nested payload')
    data = io.BytesIO()
    with zipfile.ZipFile(data, 'w') as archive:
        archive.writestr('ordinary.txt', 'ignored')
        archive.writestr('secret.txt', 'plain payload')
        archive.writestr('inner.zip', inner_data.getvalue())
    closed = []
    original = zipfile.ZipFile.close
    def close(self):
        result = original(self)
        # Do not retain self: ZipFile.__del__ also calls close, and retaining
        # an object during finalization resurrects it on older Python runtimes.
        closed.append(self.fp is None)
        return result
    monkeypatch.setattr(zipfile.ZipFile, 'close', close)
    result = zip_decode(data.getvalue())
    assert 'error' not in result
    assert any('plain payload' in finding for finding in result['findings'])
    assert any('nested payload' in finding for finding in result['findings'])
    assert len(closed) >= 2 and all(closed)
