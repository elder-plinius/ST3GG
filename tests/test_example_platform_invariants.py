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


def test_legacy_xattr_check_reports_unavailable_api(tmp_path, monkeypatch):
    monkeypatch.delattr(os, 'listxattr', raising=False)
    (tmp_path / 'example_xattr.txt').write_text('carrier')
    source = Path('test_examples.py').read_text()
    start = source.index('# Extended attributes\n')
    end = source.index('# TLS cert', start)
    results = []
    namespace = dict(os=os, EXAMPLES_DIR=tmp_path,
                     record=lambda *args: results.append(args))
    exec(compile(source[start:end], 'test_examples.py', 'exec'), namespace)
    assert results and results[0][1] == 'WARN'
