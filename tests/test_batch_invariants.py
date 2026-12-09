import pytest
from PIL import Image

from steg_core import create_config, encode_batch, decode


@pytest.mark.parametrize('data,configs', [([b'a'], []), ([], [create_config()])])
def test_batch_never_truncates_zip(data, configs):
    with pytest.raises(ValueError, match='exactly one'):
        encode_batch(Image.new('RGB', (32, 32)), data, configs)


@pytest.mark.parametrize('first,second', [
    (create_config('RGB'), create_config('B')),
    (create_config('R', 2), create_config('R', 2, bit_offset=1)),
])
def test_batch_rejects_overwriting_another_header(first, second):
    with pytest.raises(ValueError, match='overlap'):
        encode_batch(Image.new('RGB', (32, 32)), [b'a', b'b'], [first, second])


def test_disjoint_planes_remain_independently_readable():
    configs = [create_config('R', 2), create_config('R', 3, bit_offset=2),
               create_config('GB', 1, strategy='spread')]
    payloads = [b'red low', b'red high', b'other channels']
    encoded = encode_batch(Image.new('RGBA', (48, 48)), payloads, configs)
    assert [decode(encoded, config) for config in configs] == payloads
