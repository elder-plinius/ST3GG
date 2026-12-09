# PNG metadata and filenames

Mutation and analysis share a structural PNG parser: complete bounded chunks,
valid type letters, one initial valid IHDR, legal palette/IDAT order, at least one
IDAT, and an empty terminal IEND. Mutators require CRC integrity; forensic
analysis preserves CRC diagnostics and marks the file invalid. Trailing data is
preserved and cannot impersonate IEND. Custom metadata chunks must be ancillary
and private, with an uppercase reserved third letter.

Keywords obey PNG's 1–79-byte Latin-1 rules. Text is NUL-free and at most 1 MiB;
UTF-8 international fields and compression headers are validated. Compressed
zTXt/iTXt must be a single complete bounded stream; compressed iTXt is actually
inflated. PIL metadata writes follow the same text contract. This validates
framing and metadata, not the decompressed IDAT pixel stream.

Regression command: `.venv/bin/python -m pytest tests/test_png_invariants.py`.


## Generated filenames

Template names must exist, custom templates must be supplied, random fields
contain 1–64 digits, extensions contain only a dot plus alphanumerics, and the
result fits the 255-byte component limit. A requested extension cannot introduce
a directory separator; huge random fields fail before allocating their output.

Regression command: `.venv/bin/python -m pytest tests/test_filename_invariants.py`.


PNG filter analysis uses packed row widths, rejects unsupported interlacing,
and bounds inflation to exact scanline size and 64 MiB. Appended-data detection
uses the real terminal chunk. Run `python -m pytest tests/test_png_invariants.py
tests/test_png_analysis_invariants.py tests/test_filename_invariants.py`.
