import io
import pytest
from PIL import Image
from typer.testing import CliRunner
import cli

@pytest.fixture
def image_bytes():
    buffer = io.BytesIO()
    # Distinct channels make reordered-channel extraction observable.
    Image.new('RGB', (8, 8), (1, 2, 4)).save(buffer, 'PNG')
    return buffer.getvalue()

@pytest.mark.parametrize('options', [[], ['--full']])
def test_documented_analyze_command_handles_actual_core_result(tmp_path, image_bytes, options):
    path = tmp_path / 'carrier.png'
    path.write_bytes(image_bytes)
    result = CliRunner().invoke(cli.app, ['analyze', str(path), *options])
    assert result.exit_code == 0, result.exception or result.output
    assert 'LSB' in result.output
