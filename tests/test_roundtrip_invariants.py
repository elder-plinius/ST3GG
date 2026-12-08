import io

import numpy as np
import pytest
from PIL import Image
from hypothesis import given, settings, strategies as st

from steg_core import (Channel, CHANNEL_PRESETS, EncodingStrategy, StegConfig,
                       StegHeader, create_config, encode, decode, detect_encoding,
                       calculate_capacity)


@pytest.mark.parametrize('preset', list(CHANNEL_PRESETS))
@pytest.mark.parametrize('bits', range(1, 9))
@pytest.mark.parametrize('strategy', list(EncodingStrategy))
def test_all_wire_layouts_roundtrip(preset, bits, strategy):
    config = create_config(preset, bits, compress=False, strategy=strategy.value, seed=0)
    image = Image.new('RGBA', (24, 24), (81, 152, 201, 233))
    payload = bytes(range(16))
    result = encode(image, payload, config)
    assert decode(result, config) == payload
    assert image.getpixel((0, 0)) == (81, 152, 201, 233)


@pytest.mark.parametrize('strategy', list(EncodingStrategy))
@pytest.mark.parametrize('compressed', [True, False])
def test_auto_detection_preserves_strategy_offset_seed_and_compression(strategy, compressed):
    config = create_config('GB', 3, compress=compressed, strategy=strategy.value,
                           bit_offset=5, seed=0)
    result = encode(Image.new('RGB', (32, 32)), b'secret' * 12, config)
    found = detect_encoding(result)
    assert found['config']['strategy'] == strategy.value
    assert found['config']['bit_offset'] == 5
    assert found['config']['seed'] == 0
    assert found['config']['compression'] == compressed
    assert decode(result) == b'secret' * 12


@pytest.mark.parametrize('strategy', list(EncodingStrategy))
@pytest.mark.parametrize('bits', range(1, 9))
def test_exact_capacity_and_empty_payload(strategy, bits):
    config = create_config('RGB', bits, compress=False, strategy=strategy.value)
    image = Image.new('RGB', (16, 16))
    size = calculate_capacity(image, config)['usable_bytes']
    for payload in (b'', b'a' * size):
        assert decode(encode(image, payload, config), config) == payload
    with pytest.raises(ValueError, match='large'):
        encode(image, b'a' * (size + 1), config)


def test_exact_header_carrier_is_detectable():
    config = create_config('R', 1, compress=False)
    encoded = encode(Image.new('RGB', (16, 16)), b'', config)
    assert detect_encoding(encoded)
    assert decode(encoded) == b''


@pytest.mark.parametrize('strategy', list(EncodingStrategy))
def test_password_header_is_readable_only_with_password(strategy):
    config = create_config(strategy=strategy.value)
    result = encode(Image.new('RGB', (32, 32)), b'hello', config, password='test')
    assert detect_encoding(result) is None
    assert detect_encoding(result, password='wrong') is None
    assert detect_encoding(result, password='test')
    assert decode(result, password='test') == b'hello'


def test_seed_zero_is_distinct_and_missing_seed_reproducible():
    image = Image.new('RGB', (32, 32))
    configs = [create_config(strategy='randomized', seed=seed) for seed in (None, 0, 42)]
    encoded = [encode(image, b'seed payload', config) for config in configs]
    assert encoded[0].tobytes() == encoded[2].tobytes()
    # Exclude bootstrap pixels: different serialized seeds alone do not prove
    # that seed zero selects a different payload traversal.
    payload_start = ((32 * 8 + 2) // 3) * 4
    assert encoded[0].tobytes()[payload_start:] != encoded[1].tobytes()[payload_start:]
    for result in encoded:
        assert decode(result) == b'seed payload'


@settings(max_examples=80, deadline=None, derandomize=True)
@given(payload=st.binary(max_size=128), bits=st.integers(1, 8),
       strategy=st.sampled_from(list(EncodingStrategy)), compressed=st.booleans(),
       preset=st.sampled_from(list(CHANNEL_PRESETS)), seed=st.integers(0, 2**32-1),
       offset_fraction=st.integers(0, 7))
def test_generated_roundtrip_and_untouched_bits(payload, bits, strategy, compressed,
                                              preset, seed, offset_fraction):
    offset = offset_fraction % (9 - bits)
    config = create_config(preset, bits, compressed, strategy.value, offset, seed)
    rng = np.random.default_rng(1024)
    original = rng.integers(0, 256, (40, 40, 4), dtype=np.uint8)
    image = Image.fromarray(original)
    encoded = encode(image, payload, config)
    buffer = io.BytesIO()
    encoded.save(buffer, format='PNG')
    reloaded = Image.open(io.BytesIO(buffer.getvalue()))
    assert decode(reloaded, config) == payload
    changes = original ^ np.array(encoded)
    masks = np.full(4, 255, dtype=np.uint8)
    masks[[c.value for c in config.channels]] = (~(((1 << bits)-1) << offset)) & 255
    assert not np.any(changes & masks)
