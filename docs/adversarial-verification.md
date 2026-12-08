# Adversarial verification after end-to-end tests

An independent agent reviewed the invariant patch at `0be17b3` and attacked its
public entry points and browser storage assumptions. It added regression tests
without editing product code; the implementing agent fixed the confirmed cases,
and the reviewer independently reran the tests and reviewed the fixes through
`faf77de` and `f1c8d42`.

## Confirmed gaps and resulting checks

| Gap | Counterexample | Enforcement and regression |
| --- | --- | --- |
| Format-specific validation bypass | Call `png_extract_lsb` directly or through `execute_action` with width 0/9/boolean, duplicate channels, or unknown channels. | Validate before pixel processing and return tool failure. Valid BGR extraction remains supported. |
| CLI/core schema mismatch | Run actual `analyze`, with and without `--full`, against a real PNG. | Read the channel-level chi-square indicator; both complete successfully. |
| Nested PNG loses exact pixels | Encode a semi-transparent inner PNG, embed it bare or filename-prefixed, then recurse through a destructive canvas backing store. | Both paths use `imageBytesToStegCanvas` and retain exact supported PNG bytes. |
| Raw-size nested capacity estimate | Hide 5,000 compressible bytes in a 32×32 RGBA/2-bit carrier. | Actual encoder checks prepared size. A deterministic incompressible payload still fails and leaves the carrier unchanged. |
| Stale raw-pixel cache | Encode LSB, replace pixels with actual `pvdEncode`, then export PNG. | Check a rendered snapshot and discard stale raw bytes. Export matches the current, independently decoded PVD image. Header search validates pixels once per search. |
| Unknown nested parameters | Supply an unknown mode/channel, invalid bit width, or 0/12 carriers. | Reject with the intended validation error before encoding. Incidental later exceptions do not satisfy these tests. |

The added layer has **10 Python cases and 12 JavaScript cases**. It uses real
format-specific entry points, actual Typer commands, real nested browser
functions and PVD replacement, deterministic SHA-256 incompressible data, and an
adversarial canvas double. It is additional evidence after the existing round
trips; it does not prove arbitrary inputs or actual browser rendering behavior.
No further material findings remained in the paths reviewed by the independent
agent. The pre-existing clean-image heuristic false positive remains documented.

## Ordered verification

`.github/workflows/invariants.yml` has two stages:

1. `invariants` runs the existing Python/end-to-end regressions and browser tests
   on Python 3.11 and 3.13, generates example fixtures, and runs the comprehensive
   legacy assertions.
2. `adversarial` has `needs: invariants`, so it starts only after both preceding
   matrix jobs pass. It runs the independent attack cases and then the existing
   real-code mutation checks.

Use the same order locally from the repository root:

```sh
.venv/bin/python -m pytest -q --ignore=tests/adversarial
node --test tests/js/browser_*.test.cjs
# Run fixture generation/comprehensive checks in a scratch copy to preserve examples.
.venv/bin/python -m pytest -q tests/adversarial
node --test tests/js/adversarial_*.test.cjs
.venv/bin/python scripts/verify_invariants.py --mutation-check
```

`python -m pytest -q` and `node --test tests/js/*.test.cjs` also include every new
regression in a single combined run. The standalone `test_examples.py` suite has
one known heuristic failure reproduced on the original revision; it is not
claimed to pass and its expectation has not been weakened.

The Python 3.11 CI run also exposed a test-observer lifetime bug: retaining
`ZipFile` instances from a patched `close()` could resurrect them during
`__del__`. Cleanup verification records closed-state booleans instead of archive
objects, preserving the resource assertion without changing object lifetimes.
The verification matrix keeps Python 3.11 coverage to guard this portability gap.
