# Analysis reader boundaries

Invalid tool dictionaries cannot become successful registry results. Validate bit
widths and channel selections at the format-specific entry point, including
calls routed through the registry; raw BGR extraction remains supported.

GZip optional fields must fit, terminate, and have valid method/flags/header CRC.
SQLite analysis quotes identifiers, opens read-only, bounds cells when supported,
and closes/removes temporary resources on errors. Selected ZIP member reads are
limited to 16 MiB and nested previews are streamed. Readers close on exceptions.

Run `python -m pytest tests/test_analysis_invariants.py`, followed by
`python -m pytest tests/adversarial`. ZIP close observers retain booleans rather
than finalizing archive objects; Python 3.11/3.13 guard that portability issue.
