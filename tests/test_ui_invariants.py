import io
import re
from types import SimpleNamespace

import numpy as np
import pytest
from PIL import Image

import crypto
import steg_core
from steg_core import Channel, create_config, encode, decode
from source_functions import load_functions


@pytest.fixture
def web():
    namespace = dict(steg_core=steg_core, crypto=crypto, np=np, io=io, re=re, Image=Image,
                     EncodingStrategy=steg_core.EncodingStrategy,
                     encode=encode, decode=decode, create_config=create_config,
                     calculate_capacity=steg_core.calculate_capacity, smart_scan_image=lambda *_: [],
                     extract_file_from_data=lambda data: (None, data))
    return load_functions('webui.py', ['extract_raw_lsb', 'matryoshka_encode', 'matryoshka_decode',
                                      '_calculate_capacity_bytes', 'is_image_data'], namespace)


def test_web_raw_extraction_does_not_fabricate_bytes(web):
    data = web['extract_raw_lsb'](Image.new('RGB', (1, 1)), [Channel.R], max_bytes=10000)
    assert data == b''
    with pytest.raises(ValueError):
        web['extract_raw_lsb'](Image.new('RGB', (1, 1)), [], bits=0)


def test_raw_extraction_honors_seed_zero_and_offset(web):
    image = Image.fromarray(np.random.default_rng(12).integers(0, 256, (16, 16, 4), dtype=np.uint8))
    actual = web['extract_raw_lsb'](image, [Channel.G], bits=2, bit_offset=6, max_bytes=10,
                                  strategy=steg_core.EncodingStrategy.RANDOMIZED, seed=0)
    expected = steg_core.extract_raw_lsb(image, [Channel.G], 2, 10,
                                        steg_core.EncodingStrategy.RANDOMIZED, bit_offset=6, seed=0)
    assert actual == expected


def test_nested_capacity_uses_actual_compressed_payload(web):
    image = Image.new('RGB', (32, 32))
    encoded, info = web['matryoshka_encode'](b'a' * 5000, [(image, 'carrier.png')])
    assert decode(encoded) == b'a' * 5000
    assert info[0]['capacity'] == steg_core.calculate_capacity(image, create_config('RGBA', 2))['usable_bytes']


def test_nested_wrong_password_is_an_error(web):
    if not crypto.HAS_CRYPTO:
        pytest.skip('cryptography unavailable')
    image = Image.new('RGB', (64, 64))
    encoded, _ = web['matryoshka_encode'](b'secret', [(image, 'carrier.png')], password='right')
    result = web['matryoshka_decode'](encoded, password='wrong')[0]
    assert result['type'] == 'error'
    assert 'raw_data' not in result


def test_password_nested_outer_layers_remain_decodable(web):
    if not crypto.HAS_CRYPTO:
        pytest.skip('cryptography unavailable')
    carriers = [(Image.new('RGB', (32, 32)), 'inner.png'), (Image.new('RGB', (64, 64)), 'outer.png')]
    encoded, _ = web['matryoshka_encode'](b'secret', carriers, password='right')
    result = web['matryoshka_decode'](encoded, password='right')[0]
    assert result['nested_results'][0]['raw_data'] == b'secret'


@pytest.mark.parametrize('depth', [-1, 12, True, 1.5])
def test_nested_depth_is_bounded(web, depth):
    with pytest.raises(ValueError):
        web['matryoshka_decode'](Image.new('RGB', (32, 32)), max_depth=depth)


def test_carrier_depth_is_bounded(web):
    carrier = (Image.new('RGB', (32, 32)), 'carrier.png')
    with pytest.raises(ValueError):
        web['matryoshka_encode'](b'payload', [carrier] * 12)


def test_tui_checked_encryption_cannot_skip_empty_password(tmp_path):
    carrier = tmp_path / 'carrier.png'
    output = tmp_path / 'out.png'
    Image.new('RGB', (32, 32)).save(carrier)
    messages = []
    values = {'#encode-input': str(carrier), '#encode-output': str(output),
              '#encode-channels': 'RGB', '#encode-bits': 1, '#encode-text': 'secret',
              '#encode-compress': True, '#encode-encrypt': True, '#encode-password': ''}
    log = SimpleNamespace(clear=lambda: None, write_line=messages.append)
    def query(selector, *args):
        return log if selector == '#encode-log' else SimpleNamespace(value=values[selector], text=values[selector])
    app = SimpleNamespace(query_one=query, notify=lambda *a, **kw: None)
    namespace = dict(Log=object, Input=object, Select=object, TextArea=object, Switch=object,
                     Image=Image, create_config=create_config,
                     calculate_capacity=steg_core.calculate_capacity, encrypt=crypto.encrypt, encode=encode)
    method = load_functions('tui.py', ['do_encode'], namespace)['do_encode']
    method(app)
    assert not output.exists()
    assert any('password' in message for message in messages)


def test_streamlit_checked_encryption_cannot_skip_empty_password():
    import ast
    from pathlib import Path
    tree = ast.parse(Path('app.py').read_text())
    branches = [node for node in ast.walk(tree) if isinstance(node, ast.If)
                and any(isinstance(call, ast.Call) and isinstance(call.func, ast.Name)
                        and call.func.id == 'encrypt' for call in ast.walk(node))
                and isinstance(node.test, ast.Name) and node.test.id == 'use_encryption']
    assert len(branches) == 1
    namespace = dict(use_encryption=True, encryption_password='', encryption_method='auto',
                     payload_data=b'secret', data_to_encode=b'secret', encrypt=crypto.encrypt,
                     st=SimpleNamespace(info=lambda *_: None))
    with pytest.raises(ValueError, match='password'):
        exec(compile(ast.Module(body=branches, type_ignores=[]), 'app.py', 'exec'), namespace)
