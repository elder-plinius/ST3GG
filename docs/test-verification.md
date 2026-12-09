# Component verification

Use Python 3.11+ and Node 22+. Install the editable package with its crypto extra
and `requirements-test.txt`, then run `python -m pytest -q`.

CI first runs Python regressions on 3.11/3.13, available browser regression
cases, fixture generation, and `test_comprehensive.py`. Only after both matrix
jobs pass does the independent adversarial stage run cases introduced by that
component and the codec mutation check, when present. Logs explicitly identify
components that do not introduce browser/adversarial/mutation cases.

`pytest.ini` excludes standalone example scripts with import-time side effects
from pytest collection, while retaining the existing nested tests. Generate
example fixtures in a scratch checkout when running comprehensive checks locally.
The separate `test_examples.py` has a known clean-image heuristic false positive;
its expectation is unchanged.

The shared AST and browser loaders execute product functions without starting
optional UI servers. They are test infrastructure, not formal verification.
