import struct

import pytest
from PIL import Image

from steg_core import (Channel, StegConfig, create_config, get_channel_preset,
                       calculate_capacity, encode)


@pytest.mark.parametrize('kwargs', [
    {'channels': []}, {'channels': [Channel.R, Channel.R]},
    {'channels': [Channel.B, Channel.R]}, {'channels': [0]},
    {'bits_per_channel': 0}, {'bits_per_channel': 9}, {'bits_per_channel': True},
    {'bits_per_channel': 1.5}, {'bit_offset': -1}, {'bit_offset': 8},
    {'bits_per_channel': 2, 'bit_offset': 7}, {'seed': -1},
    {'seed': 2**32}, {'seed': True}, {'strategy': 'interleaved'},
    {'use_compression': 1},
])
def test_invalid_config_rejected(kwargs):
    with pytest.raises(ValueError):
        StegConfig(**kwargs)


@pytest.mark.parametrize('kwargs', [
    {'channels': 'oops'}, {'bits': 0}, {'bits': 9},
    {'strategy': 'oops'}, {'bits': 3, 'bit_offset': 6},
])
def test_factory_never_silently_changes_config(kwargs):
    with pytest.raises(ValueError):
        create_config(**kwargs)


def test_preset_returns_owned_list():
    get_channel_preset('RGB').clear()
    assert len(get_channel_preset('RGB')) == 3


@pytest.mark.parametrize('mask,bits,offset,flags', [
    (0, 1, 0, 2), (16, 1, 0, 2), (1, 0, 0, 2),
    (1, 2, 7, 2), (1, 1, 0, 6), (1, 1, 0, 16),
])
def test_invalid_wire_config(mask, bits, offset, flags):
    with pytest.raises(ValueError):
        StegConfig.from_bytes(struct.pack('>BBBBI', mask, bits, offset, flags, 0))


@pytest.mark.parametrize('size', [0, 7, 9])
def test_config_wire_size(size):
    with pytest.raises(ValueError):
        StegConfig.from_bytes(bytes(size))


def test_mutation_revalidated_at_boundaries():
    config = StegConfig()
    config.channels.append(Channel.R)
    image = Image.new('RGB', (32, 32))
    for operation in (config.to_bytes, lambda: calculate_capacity(image, config),
                      lambda: encode(image, b'payload', config)):
        with pytest.raises(ValueError):
            operation()


def test_tiny_capacity_is_nonnegative():
    cap = calculate_capacity(Image.new('RGB', (1, 1)), StegConfig())
    assert cap['usable_bits'] == cap['usable_bytes'] == 0
