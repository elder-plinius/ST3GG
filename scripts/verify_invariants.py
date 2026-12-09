#!/usr/bin/env python3
"""Check real codec properties; optionally prove regression checks can fail.

No hand-written model is substituted for steg_core.py. Mutants run in temporary
copies and the working checkout is never modified.
"""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
TESTS = ['tests/test_roundtrip_invariants.py', 'tests/test_header_invariants.py']
MUTANTS = [
    ('seed-zero-aliases-42',
     'rng = np.random.default_rng(42 if seed is None else seed)',
     'rng = np.random.default_rng(seed or 42)',
     'tests/test_roundtrip_invariants.py::test_seed_zero_is_distinct_and_missing_seed_reproducible'),
    ('cleared-unselected-bits',
     'clear_mask = ~bit_mask & 0xFF',
     'clear_mask = 0',
     'tests/test_roundtrip_invariants.py::test_generated_roundtrip_and_untouched_bits'),
    ('ignored-compressed-trailer',
     'if inflater.unused_data or inflater.unconsumed_tail:',
     'if False:',
     'tests/test_header_invariants.py::test_compressed_stream_must_be_exact'),
]


def run_tests(directory, tests):
    env = dict(os.environ, PYTHONPATH=str(directory))
    return subprocess.run([sys.executable, '-m', 'pytest', '-q', '--tb=short', *tests],
                          cwd=directory, env=env, capture_output=True, text=True, timeout=60)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--mutation-check', action='store_true')
    args = parser.parse_args()
    baseline = run_tests(ROOT, TESTS)
    print(baseline.stdout, end='')
    if baseline.returncode:
        print(baseline.stderr, file=sys.stderr)
        return baseline.returncode
    if not args.mutation_check:
        return 0
    source = (ROOT / 'steg_core.py').read_text()
    for name, before, after, target in MUTANTS:
        if before not in source:
            raise RuntimeError(f'{name}: product source changed; review the mutation and skill coverage')
        with tempfile.TemporaryDirectory(prefix='st3gg-invariants-') as temporary:
            directory = Path(temporary)
            (directory / 'steg_core.py').write_text(source.replace(before, after))
            (directory / 'tests').mkdir()
            for path in TESTS:
                shutil.copy2(ROOT / path, directory / path)
            result = run_tests(directory, [target])
            # pytest 1 means a real test failure, rather than an import/tool error.
            if result.returncode != 1 or 'FAILED' not in result.stdout:
                print(result.stdout, end='')
                print(result.stderr, file=sys.stderr)
                raise RuntimeError(f'{name}: expected regression was not detected')
            print(f'DETECTED {name}: {target}')
    # Recheck the original after all scratch mutations.
    clean = run_tests(ROOT, TESTS)
    print(clean.stdout, end='')
    return clean.returncode


if __name__ == '__main__':
    sys.exit(main())
