---
name: verify-steg-roundtrip
description: Check ST3GG codec round trips, bit-plane isolation, seed semantics, and bounded frame decoding after changes to steg_core.py, using tests of real code and mutation checks.
---

# Verify ST3GG codec invariants

Property: encoding and decoding preserve every payload byte while leaving every
unselected channel/bit plane unchanged, and decoding accepts only complete,
bounded, self-consistent frames.

Harm: a broken layout silently loses hidden data, overwrites another payload, or
lets a forged header trigger excessive allocation/decompression.

## Scope and coverage record

Last confirmed against product commit:
`c3489e403ac489dfa5af68aee6fb80466f163946`.

Covered product file: `steg_core.py`, specifically `StegConfig`, `StegHeader`,
`_bytes_to_bits_array`, `_bits_array_to_bytes`, `_generate_pixel_indices`,
`_extract_bit_units`, `_embed_units`, `_find_header`, `calculate_capacity`,
`encode`, `decode`, and `detect_encoding`.

Checks: `tests/test_roundtrip_invariants.py` and
`tests/test_header_invariants.py`. The former exhausts 15 channel masks × 8 bit
widths × 4 strategies for an explicit configuration. Additional cases cover
capacity edges, empty data, automatic detection with offsets/compression/seed,
password-derived magic, and omitted/zero seeds. Hypothesis 6.170.34 runs 80
reproducible generated cases with payloads of 0–128 bytes, 40×40 RGBA carriers,
all legal bit offsets, both compression choices, and uint32 seeds. A PNG save/load
cycle is part of the generated property. Header tests cover bounds, malformed
fields, truncated/concatenated/trailing compressed streams, and output limits.

These are executable generated-input checks, **not a formal proof**. They run
real Python code rather than a hand model. They do not enumerate all payloads,
image sizes, or seeds, prove the absence of bugs, verify NumPy/zlib/Pillow,
cryptography, GUI behavior, or browser canvas rendering. The default decoded
output limit is 64 MiB; generated payload bounds are much smaller.

## Setup and one-command check

Use Python 3.11 or newer in the repository root:

```sh
uv venv .venv
uv pip install --python .venv/bin/python -e '.[crypto]' -r requirements-test.txt
.venv/bin/python scripts/verify_invariants.py --mutation-check
```

The final command checks the clean code, creates three temporary real-code
mutants, requires each targeted regression to fail with pytest exit 1, and checks
the clean code again. It never edits the working checkout. It normally takes a
few seconds and each pytest subprocess has a 60-second limit. Pytest 9.2.0 and
Hypothesis 6.170.34 are pinned in `requirements-test.txt`. Pillow/NumPy follow the
project's declared dependency ranges and should be recorded when reproducing a
platform-specific failure.

Expected mutations and counterexamples:

1. Change the randomized generator to `seed or 42`: seed 0 and seed 42 produce
   identical encoded pixels. `test_seed_zero_is_distinct_and_missing_seed_reproducible`
   must fail.
2. Change the v3 clear mask to zero: encode a payload into selected low bit planes,
   and previously unselected high bits are cleared. The generated untouched-bits
   property must fail.
3. Ignore `inflater.unused_data`: a compressed payload plus a second stream or
   trailer is accepted. `test_compressed_stream_must_be_exact` must fail.

A mutation that is no longer applicable is a coverage maintenance error, not a
passing verification. An import/collection error is also not a detected mutant.

## Responding to failures and changes

Read the failing concrete configuration and Hypothesis example. Reproduce it
against the actual functions before changing the property. If product behavior
violates the stated property, keep the counterexample as a regression and fix
the code. Do not weaken a property to make a finding disappear.

For intended format changes, inspect header layout, bootstrap reservation,
traversal, seed serialization, padding, capacity, and decoder limits together.
Update tests, mutations, `docs/invariants.md`, and this scope record. Run the
command above and `python -m pytest -q`; run `node --test tests/js/*.test.cjs` when
v3 interoperability changes. Move the sync commit forward only after confirming
that the checks still describe the code at that commit.

Use `/maintain-formal-verification-skill` when later changes have not rechecked
this coverage. If that skill is unavailable, follow this maintenance procedure
and preserve the concrete failing example.

## Independent post-end-to-end checks

After the existing round-trip/end-to-end suite, also run the independent layer:

```sh
.venv/bin/python -m pytest -q tests/adversarial
node --test tests/js/adversarial_*.test.cjs
```

See `docs/adversarial-verification.md` for its findings and boundaries. CI orders
this layer after the existing regression matrix with `needs: invariants` and
then runs the mutation check. This additional evidence does not expand the
formal scope claim or turn generated testing into a proof.
