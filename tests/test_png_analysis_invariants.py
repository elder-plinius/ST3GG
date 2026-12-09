import struct
import zlib
import pytest
from analysis_tools import png_filter_analysis, png_detect_appended_data
from injector import _make_chunk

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
