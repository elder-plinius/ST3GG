"""Independent boundary attacks through format-specific and CLI public entry points."""
import io

import pytest
from PIL import Image
from typer.testing import CliRunner

import cli
from analysis_tools import execute_action, png_extract_lsb


@pytest.fixture
def image_bytes():
    buffer = io.BytesIO()
    # Distinct channels make reordered-channel extraction observable.
    Image.new('RGB', (8, 8), (1, 2, 4)).save(buffer, 'PNG')
    return buffer.getvalue()


@pytest.mark.parametrize('kwargs', [
    {'bits': 0}, {'bits': 9}, {'bits': True},
    {'channels': ''}, {'channels': 'typo'}, {'channels': 'R?'},
    {'channels': 'RR'},
])
def test_format_specific_lsb_reader_cannot_bypass_configuration_validation(image_bytes, kwargs):
    direct = png_extract_lsb(image_bytes, **kwargs)
    assert direct.get('error'), direct
    assert not direct.get('found'), direct
    routed = execute_action('png_extract_lsb', image_bytes, **kwargs)
    assert not routed.success, routed


def test_valid_reordered_raw_channels_remain_available(image_bytes):
    rgb = png_extract_lsb(image_bytes, bits=1, channels='RGB')
    bgr = png_extract_lsb(image_bytes, bits=1, channels='BGR')
    assert rgb['found'] and bgr['found']
    assert bgr['extracted_size'] == rgb['extracted_size'] == 24
    assert rgb['raw_data'] != bgr['raw_data']


@pytest.mark.parametrize('options', [[], ['--full']])
def test_documented_analyze_command_handles_actual_core_result(tmp_path, image_bytes, options):
    path = tmp_path / 'carrier.png'
    path.write_bytes(image_bytes)
    result = CliRunner().invoke(cli.app, ['analyze', str(path), *options])
    assert result.exit_code == 0, result.exception or result.output
    assert 'LSB' in result.output
