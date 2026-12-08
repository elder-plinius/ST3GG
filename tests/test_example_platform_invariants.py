import os
from pathlib import Path

from source_functions import load_functions


def test_generator_handles_missing_xattr_api(tmp_path, monkeypatch):
    monkeypatch.delattr(os, 'setxattr', raising=False)
    namespace = dict(os=os, OUTPUT_DIR=str(tmp_path), PLINIAN_DIVIDER='test payload')
    generate = load_functions('examples/generate_examples.py', ['generate_xattr_steg'], namespace)['generate_xattr_steg']
    path = generate()
    assert Path(path).is_file()
    assert 'innocuous' in Path(path).read_text()
