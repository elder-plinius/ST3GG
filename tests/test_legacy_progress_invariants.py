import json
from pathlib import Path
import struct
import subprocess
import sys


def test_legacy_dns_packet_loop_terminates_and_preserves_labels():
    source = Path('test_examples.py').read_text()
    start = source.index('    labels = []', source.index('# --- DNS Tunneling ---'))
    end = source.index('    if labels:', start)
    # Execute the actual loop with one DNS label at its documented offset.
    import textwrap
    body = textwrap.dedent(source[start:end])
    packet = bytes(54) + b'\x04ABCD\x00'
    data = bytes(24) + struct.pack('<IIII', 0, 0, len(packet), len(packet)) + packet
    program = 'import struct\ndata = ' + repr(data) + '\n' + body + '\nprint(labels)'
    result = subprocess.run([sys.executable, '-c', program], capture_output=True,
                            text=True, timeout=2)
    assert result.returncode == 0, result.stderr
    assert result.stdout.strip() == "['ABCD']"
