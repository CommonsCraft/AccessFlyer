#!/usr/bin/env python3
# @module: accessflyer.cli.qr
# @purpose: Pure-stdlib ISO/IEC 18004 Byte-mode Level M QR encoder (Versions 1-10) and SVG renderer.
# @depends-on: html
# @exports: encode_qr_matrix, render_qr_svg
"""Zero-dependency Byte-mode Level M QR code encoder (versions 1 through 10)."""

from __future__ import annotations

import html

# (version, total_codewords, ec_per_block, group1_blocks, group1_data, group2_blocks, group2_data)
_VERSION_SPECS: dict[int, tuple[int, int, int, int, int, int]] = {
    1: (26, 10, 1, 16, 0, 0),
    2: (44, 16, 1, 28, 0, 0),
    3: (70, 26, 1, 44, 0, 0),
    4: (100, 18, 2, 32, 0, 0),
    5: (134, 24, 2, 43, 0, 0),
    6: (172, 16, 4, 27, 0, 0),
    7: (196, 18, 4, 31, 0, 0),
    8: (242, 22, 2, 38, 2, 39),
    9: (292, 22, 3, 36, 2, 37),
    10: (346, 26, 4, 43, 1, 44),
}

_ALIGNMENT_CENTERS: dict[int, list[int]] = {
    1: [],
    2: [6, 18],
    3: [6, 22],
    4: [6, 26],
    5: [6, 30],
    6: [6, 34],
    7: [6, 22, 38],
    8: [6, 24, 42],
    9: [6, 26, 46],
    10: [6, 28, 50],
}

_GF_EXP = [0] * 512
_GF_LOG = [0] * 256
_x = 1
for _i in range(255):
    _GF_EXP[_i] = _x
    _GF_LOG[_x] = _i
    _x <<= 1
    if _x & 0x100:
        _x ^= 0x11D
for _i in range(255, 512):
    _GF_EXP[_i] = _GF_EXP[_i - 255]


def _gf_mul(a: int, b: int) -> int:
    if a == 0 or b == 0:
        return 0
    return _GF_EXP[_GF_LOG[a] + _GF_LOG[b]]


def _rs_generator(degree: int) -> list[int]:
    poly = [1]
    for i in range(degree):
        root = _GF_EXP[i]
        nxt = [0] * (len(poly) + 1)
        for j, coef in enumerate(poly):
            nxt[j] ^= coef
            nxt[j + 1] ^= _gf_mul(coef, root)
        poly = nxt
    return poly


def _rs_remainder(data: list[int], degree: int) -> list[int]:
    gen = _rs_generator(degree)
    res = list(data) + [0] * degree
    for i in range(len(data)):
        factor = res[i]
        if factor != 0:
            for j in range(1, len(gen)):
                res[i + j] ^= _gf_mul(gen[j], factor)
    return res[len(data) :]


def _select_version(byte_len: int) -> int:
    for version in range(1, 11):
        _, _, g1b, g1d, g2b, g2d = _VERSION_SPECS[version]
        data_cw = g1b * g1d + g2b * g2d
        count_bits = 8 if version < 10 else 16
        capacity_bits = data_cw * 8
        needed_bits = 4 + count_bits + byte_len * 8
        if needed_bits <= capacity_bits:
            return version
    raise ValueError(
        f"QR payload too long ({byte_len} bytes); max is 213 bytes for versions 1-10."
    )


def _append_bits(bits: list[int], value: int, length: int) -> None:
    for shift in range(length - 1, -1, -1):
        bits.append((value >> shift) & 1)


def _encode_codewords(payload: bytes, version: int) -> list[int]:
    _, ec_len, g1b, g1d, g2b, g2d = _VERSION_SPECS[version]
    data_cw = g1b * g1d + g2b * g2d
    bits: list[int] = []
    _append_bits(bits, 0b0100, 4)  # Byte mode
    _append_bits(bits, len(payload), 8 if version < 10 else 16)
    for b in payload:
        _append_bits(bits, b, 8)
    max_bits = data_cw * 8
    _append_bits(bits, 0, min(4, max_bits - len(bits)))
    while len(bits) % 8 != 0:
        bits.append(0)
    data = [
        int("".join(str(bits[i + k]) for k in range(8)), 2)
        for i in range(0, len(bits), 8)
    ]
    pad_bytes = (0xEC, 0x11)
    idx = 0
    while len(data) < data_cw:
        data.append(pad_bytes[idx % 2])
        idx += 1

    blocks: list[list[int]] = []
    ecs: list[list[int]] = []
    offset = 0
    for count, size in ((g1b, g1d), (g2b, g2d)):
        for _ in range(count):
            blk = data[offset : offset + size]
            offset += size
            blocks.append(blk)
            ecs.append(_rs_remainder(blk, ec_len))

    out: list[int] = []
    max_d = max(len(b) for b in blocks)
    for i in range(max_d):
        for blk in blocks:
            if i < len(blk):
                out.append(blk[i])
    for i in range(ec_len):
        for ec in ecs:
            out.append(ec[i])
    return out


def _draw_finder(
    grid: list[list[int]], fixed: list[list[bool]], top: int, left: int
) -> None:
    size = len(grid)
    for dy in range(-1, 8):
        for dx in range(-1, 8):
            r, c = top + dy, left + dx
            if 0 <= r < size and 0 <= c < size:
                is_border = (
                    0 <= dy <= 6 and 0 <= dx <= 6 and (dy in (0, 6) or dx in (0, 6))
                )
                is_core = 2 <= dy <= 4 and 2 <= dx <= 4
                grid[r][c] = 1 if (is_border or is_core) else 0
                fixed[r][c] = True


def _draw_alignment(
    grid: list[list[int]], fixed: list[list[bool]], cr: int, cc: int
) -> None:
    for dy in range(-2, 3):
        for dx in range(-2, 3):
            r, c = cr + dy, cc + dx
            dist = max(abs(dy), abs(dx))
            grid[r][c] = 1 if dist in (0, 2) else 0
            fixed[r][c] = True


def _bch_format(ec_bits: int, mask_id: int) -> int:
    data = (ec_bits << 3) | mask_id
    rem = data << 10
    gen = 0b10100110111
    for shift in range(14, 9, -1):
        if rem & (1 << shift):
            rem ^= gen << (shift - 10)
    return ((data << 10) | rem) ^ 0b101010000010010


def _bch_version(version: int) -> int:
    rem = version << 12
    gen = 0b1111100100101
    for shift in range(17, 11, -1):
        if rem & (1 << shift):
            rem ^= gen << (shift - 12)
    return (version << 12) | rem


def _apply_format_and_version(
    grid: list[list[int]], version: int, mask_id: int
) -> None:
    size = len(grid)
    fmt = _bch_format(0b00, mask_id)  # Level M = 00
    for i in range(15):
        bit = (fmt >> i) & 1
        if i < 6:
            grid[i][8] = bit
        elif i < 8:
            grid[i + 1][8] = bit
        else:
            grid[size - 15 + i][8] = bit
        if i < 8:
            grid[8][size - i - 1] = bit
        elif i < 9:
            grid[8][7] = bit
        else:
            grid[8][14 - i] = bit
    grid[size - 8][8] = 1
    if version >= 7:
        ver_bits = _bch_version(version)
        for i in range(18):
            bit = (ver_bits >> i) & 1
            r = i // 3
            c = size - 11 + (i % 3)
            grid[r][c] = bit
            grid[c][r] = bit


def _mask_cond(mask_id: int, r: int, c: int) -> bool:
    if mask_id == 0:
        return (r + c) % 2 == 0
    if mask_id == 1:
        return r % 2 == 0
    if mask_id == 2:
        return c % 3 == 0
    if mask_id == 3:
        return (r + c) % 3 == 0
    if mask_id == 4:
        return ((r // 2) + (c // 3)) % 2 == 0
    if mask_id == 5:
        return ((r * c) % 2) + ((r * c) % 3) == 0
    if mask_id == 6:
        return (((r * c) % 2) + ((r * c) % 3)) % 2 == 0
    return (((r + c) % 2) + ((r * c) % 3)) % 2 == 0


def _penalty(grid: list[list[int]]) -> int:
    size = len(grid)
    score = 0
    for r in range(size):
        run = 1
        for c in range(1, size):
            if grid[r][c] == grid[r][c - 1]:
                run += 1
            else:
                if run >= 5:
                    score += run - 2
                run = 1
        if run >= 5:
            score += run - 2
    for c in range(size):
        run = 1
        for r in range(1, size):
            if grid[r][c] == grid[r - 1][c]:
                run += 1
            else:
                if run >= 5:
                    score += run - 2
                run = 1
        if run >= 5:
            score += run - 2
    for r in range(size - 1):
        for c in range(size - 1):
            v = grid[r][c]
            if v == grid[r][c + 1] == grid[r + 1][c] == grid[r + 1][c + 1]:
                score += 3
    p1 = (1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0)
    p2 = (0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1)
    for r in range(size):
        row = tuple(grid[r])
        for c in range(size - 10):
            seg = row[c : c + 11]
            if seg in (p1, p2):
                score += 40
    for c in range(size):
        col = tuple(grid[r][c] for r in range(size))
        for r in range(size - 10):
            seg = col[r : r + 11]
            if seg in (p1, p2):
                score += 40
    dark = sum(sum(row) for row in grid)
    total = size * size
    pct = abs((dark * 100 // total) - 50)
    score += (pct // 5) * 10
    return score


def encode_qr_matrix(text: str) -> tuple[int, list[list[bool]]]:
    """Encode UTF-8 text into a Byte-mode Level M QR boolean matrix."""
    payload = text.encode("utf-8")
    version = _select_version(len(payload))
    size = 17 + version * 4
    base = [[0] * size for _ in range(size)]
    fixed = [[False] * size for _ in range(size)]

    _draw_finder(base, fixed, 0, 0)
    _draw_finder(base, fixed, 0, size - 7)
    _draw_finder(base, fixed, size - 7, 0)

    centers = _ALIGNMENT_CENTERS[version]
    for cr in centers:
        for cc in centers:
            if not fixed[cr][cc]:
                _draw_alignment(base, fixed, cr, cc)

    for i in range(8, size - 8):
        if not fixed[6][i]:
            base[6][i] = 1 - (i % 2)
            fixed[6][i] = True
        if not fixed[i][6]:
            base[i][6] = 1 - (i % 2)
            fixed[i][6] = True

    for i in range(9):
        if i < 8:
            fixed[i][8] = True
            fixed[8][i] = True
            fixed[size - 1 - i][8] = True
            fixed[8][size - 1 - i] = True
    fixed[8][8] = True
    if version >= 7:
        for r in range(6):
            for c in range(size - 11, size - 8):
                fixed[r][c] = True
                fixed[c][r] = True

    codewords = _encode_codewords(payload, version)
    stream_bits: list[int] = []
    for cw in codewords:
        _append_bits(stream_bits, cw, 8)

    bit_idx = 0
    col = size - 1
    upward = True
    while col > 0:
        if col == 6:
            col -= 1
        rows = range(size - 1, -1, -1) if upward else range(size)
        for r in rows:
            for dx in (0, -1):
                c = col + dx
                if not fixed[r][c]:
                    base[r][c] = (
                        stream_bits[bit_idx] if bit_idx < len(stream_bits) else 0
                    )
                    bit_idx += 1
        upward = not upward
        col -= 2

    best_grid: list[list[int]] | None = None
    best_score = 10**9
    for mask_id in range(8):
        cand = [row[:] for row in base]
        for r in range(size):
            for c in range(size):
                if not fixed[r][c] and _mask_cond(mask_id, r, c):
                    cand[r][c] ^= 1
        _apply_format_and_version(cand, version, mask_id)
        sc = _penalty(cand)
        if sc < best_score:
            best_score = sc
            best_grid = cand

    assert best_grid is not None
    return version, [[bool(cell) for cell in row] for row in best_grid]


def render_qr_svg(
    matrix: list[list[bool]],
    label: str = "QR code link",
    fg: str = "#000000",
    bg: str = "#ffffff",
    quiet: int = 4,
    pixel_size: int = 220,
) -> str:
    """Render a boolean QR matrix to a crisp accessible SVG string with quiet zone."""
    size = len(matrix)
    view = size + quiet * 2
    safe_label = html.escape(label, quote=True)
    rects: list[str] = []
    for r, row in enumerate(matrix):
        start = -1
        for c in range(size + 1):
            dark = c < size and row[c]
            if dark and start == -1:
                start = c
            elif not dark and start != -1:
                rects.append(
                    f'<rect x="{start + quiet}" y="{r + quiet}" width="{c - start}" height="1"/>'
                )
                start = -1
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {view} {view}" '
        f'width="{pixel_size}" height="{pixel_size}" role="img" aria-label="{safe_label}" '
        f'shape-rendering="crispEdges" class="af-qr-svg">'
        f"<title>{safe_label}</title>"
        f'<rect width="{view}" height="{view}" fill="{html.escape(bg, quote=True)}"/>'
        f'<g fill="{html.escape(fg, quote=True)}">{"".join(rects)}</g></svg>'
    )
