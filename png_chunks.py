"""PNG framing shared by mutation and forensic readers.

Trailing bytes are preserved as forensic data and are never searched for chunks.
"""
import struct
import zlib

PNG_SIGNATURE = b'\x89PNG\r\n\x1a\n'


def validate_chunk_type(chunk_type):
    if (not isinstance(chunk_type, bytes) or len(chunk_type) != 4
            or any(not (65 <= c <= 90 or 97 <= c <= 122) for c in chunk_type)
            or not 65 <= chunk_type[2] <= 90):
        raise ValueError('PNG chunk type must be four ASCII letters with uppercase third letter')


def parse_png_chunks(data, verify_crc=True):
    """Return complete, structurally valid chunks through the real IEND."""
    if not isinstance(data, bytes) or not data.startswith(PNG_SIGNATURE):
        raise ValueError('Invalid PNG signature')
    chunks = []
    pos = 8
    saw_idat = False
    ended_idat = False
    saw_plte = False
    while pos < len(data):
        if len(data) - pos < 12:
            raise ValueError('Truncated PNG chunk header or CRC')
        length = struct.unpack_from('>I', data, pos)[0]
        kind = data[pos+4:pos+8]
        validate_chunk_type(kind)
        if length > 0x7fffffff or length > len(data) - pos - 12:
            raise ValueError('Truncated or oversized PNG chunk')
        raw = data[pos+8:pos+8+length]
        stored_crc = struct.unpack_from('>I', data, pos+8+length)[0]
        crc_valid = stored_crc == zlib.crc32(kind + raw) & 0xffffffff
        if verify_crc and not crc_valid:
            raise ValueError('PNG chunk CRC mismatch')
        if not chunks and kind != b'IHDR':
            raise ValueError('PNG must start with IHDR')
        if kind == b'IHDR':
            if chunks or length != 13:
                raise ValueError('PNG requires exactly one 13-byte IHDR')
            width, height, depth, color, compression, filtering, interlace = struct.unpack('>IIBBBBB', raw)
            depths = {0: (1, 2, 4, 8, 16), 2: (8, 16), 3: (1, 2, 4, 8), 4: (8, 16), 6: (8, 16)}
            if (not 1 <= width <= 0x7fffffff or not 1 <= height <= 0x7fffffff
                    or depth not in depths.get(color, ()) or compression or filtering or interlace not in (0, 1)):
                raise ValueError('Invalid PNG IHDR fields')
        elif kind == b'PLTE':
            if saw_plte or saw_idat or color in (0, 4) or not length or length % 3 or length > 768:
                raise ValueError('Invalid PNG palette')
            if color == 3 and length // 3 > 1 << depth:
                raise ValueError('PNG palette exceeds bit depth')
            saw_plte = True
        elif kind == b'IDAT':
            if ended_idat or (color == 3 and not saw_plte):
                raise ValueError('Invalid PNG IDAT ordering')
            saw_idat = True
        elif kind == b'IEND':
            if length or not saw_idat:
                raise ValueError('PNG requires IDAT and an empty IEND')
        elif not kind[0] & 32:
            raise ValueError('Unknown critical PNG chunk')
        if saw_idat and kind != b'IDAT':
            ended_idat = True
        chunks.append({'type': kind.decode('ascii'), 'length': length,
                       'position': pos, 'data': raw, 'crc_valid': crc_valid})
        pos += length + 12
        if kind == b'IEND':
            return chunks
    raise ValueError('PNG IEND chunk missing')
