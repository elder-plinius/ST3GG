import io
import struct
import zlib

import pytest
from PIL import Image

from injector import (inject_text_chunk, inject_itxt_chunk, inject_private_chunk,
                      read_png_chunks, extract_text_chunks, _make_chunk)
from analysis_tools import png_parse_chunks
from png_chunks import parse_png_chunks


@pytest.fixture
def png():
    buf = io.BytesIO()
    Image.new('RGB', (8, 8)).save(buf, 'PNG')
    return buf.getvalue()


def before_iend(png, chunk):
    pos = parse_png_chunks(png)[-1]['position']
    return png[:pos] + chunk + png[pos:]


@pytest.mark.parametrize('inject', [
    lambda raw: inject_text_chunk(raw, 'Comment', 'hello'),
    lambda raw: inject_itxt_chunk(raw, 'Comment', 'olá'),
    lambda raw: inject_private_chunk(raw, 'stEg', b'hello'),
])
def test_injection_uses_real_iend_and_preserves_trailing_bytes(png, inject):
    raw = before_iend(png, _make_chunk(b'stEg', b'IEND decoy')) + b'trailer IEND decoy'
    result = inject(raw)
    frames = parse_png_chunks(result)
    end = frames[-1]['position'] + 12
    assert result[end:] == b'trailer IEND decoy'
    assert frames[-1]['type'] == 'IEND'
    Image.open(io.BytesIO(result)).load()


@pytest.mark.parametrize('mutate', [
    lambda png: b'garbage IEND',
    lambda png: png[:8],
    lambda png: png[:-1],
    lambda png: png[:-12],
    lambda png: png[:8] + png[-12:],
    lambda png: png[:8] + png[8:33] * 2 + png[33:],
    lambda png: png[:-12] + _make_chunk(b'IEND', b'bad'),
    lambda png: png[:8] + struct.pack('>I', 0xffffffff) + b'IHDR' + png[16:],
])
def test_structurally_invalid_png_is_rejected_by_readers_and_writers(png, mutate):
    raw = mutate(png)
    for operation in (read_png_chunks,
                      lambda d: inject_text_chunk(d, 'Comment', 'hello'),
                      lambda d: inject_itxt_chunk(d, 'Comment', 'hello'),
                      lambda d: inject_private_chunk(d, 'stEg', b'hello')):
        with pytest.raises(ValueError):
            operation(raw)
    assert not png_parse_chunks(raw)['valid']


def test_crc_checked_by_mutators_and_reported_by_analysis(png):
    raw = bytearray(png)
    raw[29] ^= 1
    raw = bytes(raw)
    with pytest.raises(ValueError, match='CRC'):
        inject_itxt_chunk(raw, 'Comment', 'hello')
    report = png_parse_chunks(raw)
    assert not report['valid']
    assert not report['chunks'][0]['crc_valid']


@pytest.mark.parametrize('keyword', ['', 'a'*80, ' leading', 'trailing ', 'two  spaces',
                                     'null\x00key', '\x7f', '🙂'])
def test_keyword_contract(png, keyword):
    for inject in (inject_text_chunk, inject_itxt_chunk):
        with pytest.raises(ValueError):
            inject(png, keyword, 'hello')


@pytest.mark.parametrize('kind', ['IHDR', 'IDAT', 'IEND', 'tEXt', 'steg', '1234', 'sÉEg', 'x'])
def test_custom_chunks_must_be_private_ancillary_and_well_formed(png, kind):
    with pytest.raises(ValueError):
        inject_private_chunk(png, kind, b'x')


@pytest.mark.parametrize('raw', [b'Comment', b'Comment\x00', b'Comment\x00\x02\x00abc',
                                b'Comment\x00\x00\x01\x00\x00abc'])
def test_itxt_field_boundaries(png, raw):
    with pytest.raises(ValueError):
        read_png_chunks(before_iend(png, _make_chunk(b'iTXt', raw)))


def test_compressed_itxt_is_inflated(png):
    text = 'olá 🌍'
    # translated keyword is UTF-8, independently of the Latin-1 keyword.
    raw = b'Comment\x00\x01\x00pt-BR\x00' + 'Comentário'.encode() + b'\x00' + zlib.compress(text.encode())
    assert extract_text_chunks(before_iend(png, _make_chunk(b'iTXt', raw)))['Comment'] == text


@pytest.mark.parametrize('payload', [zlib.compress(b'x')[:-1], zlib.compress(b'x') + b'junk',
                                   zlib.compress(b'a' * (1024 * 1024 + 1))])
def test_compressed_text_is_bounded_and_complete(png, payload):
    raw = before_iend(png, _make_chunk(b'zTXt', b'Comment\x00\x00' + payload))
    with pytest.raises(ValueError):
        read_png_chunks(raw)


def test_all_text_chunk_formats_roundtrip(png):
    png = inject_text_chunk(png, 'Plain', 'café')
    png = inject_text_chunk(png, 'Compressed', 'café', compressed=True)
    png = inject_itxt_chunk(png, 'International', '秘密', language='zh', translated_keyword='关键字')
    assert extract_text_chunks(png) == {'Plain': 'café', 'Compressed': 'café', 'International': '秘密'}


@pytest.mark.parametrize('text', ['bad\x00text', 'x' * (1024 * 1024 + 1)])
def test_writers_do_not_emit_unreadable_text(png, text):
    from injector import inject_metadata_pil
    for operation in (lambda: inject_text_chunk(png, 'Comment', text),
                      lambda: inject_itxt_chunk(png, 'Comment', text),
                      lambda: inject_metadata_pil(Image.new('RGB', (1, 1)), {'Comment': text})):
        with pytest.raises(ValueError):
            operation()


def test_forensic_text_reader_uses_same_bounded_parser(png):
    from analysis_tools import png_extract_text_chunks
    raw = b'Comment\x00\x01\x00\x00\x00' + zlib.compress('秘密'.encode())
    report = png_extract_text_chunks(before_iend(png, _make_chunk(b'iTXt', raw)))
    assert report['text_chunks'][0]['text'] == '秘密'
    bomb = b'Comment\x00\x00' + zlib.compress(b'x' * (1024 * 1024 + 1))
    report = png_parse_chunks(before_iend(png, _make_chunk(b'zTXt', bomb)))
    assert not report['valid']
    assert any('error' in chunk.get('parsed', {}) for chunk in report['chunks'])
