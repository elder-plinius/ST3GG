import struct
import zlib

import numpy as np
import pytest
from PIL import Image

from steg_core import (StegConfig, StegHeader, EncodingStrategy, encode, decode,
                       _extract_bit_units, _generate_pixel_indices, _bytes_to_bits_array)


def carrier_with_header(header, payload=b''):
    pixels = np.zeros((64 * 64, 4), dtype=np.uint8)
    units = _bytes_to_bits_array(header + payload)
    for i, unit in enumerate(units):
        pixels[i // 3, i % 3] = unit
    return Image.fromarray(pixels.reshape(64, 64, 4))


@pytest.mark.parametrize('offset,value', [(4, 0), (4, 1), (4, 2), (4, 255),
                                         (13, 1), (15, 1), (28, 1), (31, 1)])
def test_malformed_headers_rejected(offset, value):
    raw = bytearray(StegHeader().to_bytes())
    raw[offset] = value
    with pytest.raises(ValueError):
        StegHeader.from_bytes(raw)


@pytest.mark.parametrize('field', ['payload_length', 'original_length', 'crc32'])
@pytest.mark.parametrize('value', [-1, 2**32, True])
def test_header_integer_fields(field, value):
    with pytest.raises(ValueError):
        StegHeader(**{field: value}).to_bytes()


def test_uncompressed_length_contract():
    with pytest.raises(ValueError, match='lengths must match'):
        StegHeader(config=StegConfig(use_compression=False), payload_length=1).to_bytes()


@pytest.mark.parametrize('strategy', list(EncodingStrategy))
def test_extraction_cannot_allocate_from_untrusted_length(strategy):
    pixels = np.zeros((1, 4), dtype=np.uint8)
    with pytest.raises(ValueError, match='num_units'):
        _extract_bit_units(pixels, 2**32, StegConfig(strategy=strategy), 1)
    assert len(_generate_pixel_indices(0, 0, strategy)) == 0


def test_declared_payload_checked_before_extraction():
    raw = StegHeader(payload_length=2**32-1, original_length=10).to_bytes()
    with pytest.raises(ValueError, match='capacity'):
        decode(carrier_with_header(raw), StegConfig())


def test_decoded_size_limit():
    encoded = encode(Image.new('RGB', (64, 64)), b'a' * 100, StegConfig())
    with pytest.raises(ValueError, match='max_output_bytes'):
        decode(encoded, max_output_bytes=99)
    assert decode(encoded, max_output_bytes=100) == b'a' * 100


@pytest.mark.parametrize('payload,original_length', [
    (zlib.compress(b'A' * 100_000), 1),
    (zlib.compress(b'a')[:-1], 1),
    (zlib.compress(b'a') + b'junk', 1),
    (zlib.compress(b'a') + zlib.compress(b'b'), 1),
])
def test_compressed_stream_must_be_exact(payload, original_length):
    raw = StegHeader(payload_length=len(payload), original_length=original_length).to_bytes()
    with pytest.raises(ValueError):
        decode(carrier_with_header(raw, payload), StegConfig(), verify_checksum=False)


def test_manual_config_cannot_override_compression():
    cfg = StegConfig(use_compression=False)
    encoded = encode(Image.new('RGB', (64, 64)), b'hello', cfg)
    with pytest.raises(ValueError, match='configuration'):
        decode(encoded, StegConfig())
