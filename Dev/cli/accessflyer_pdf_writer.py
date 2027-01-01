#!/usr/bin/env python3
# @module: accessflyer.cli.pdf_writer
# @purpose: Low-level PDF 1.4 primitives, WinAnsi escaping, wrapping, QR vector draw, and multi-page assembler.
# @depends-on: accessflyer_qr
# @exports: hex_to_pdf_rgb, safe_ascii, pdf_str, wrap_chars, draw_text, draw_text_rot90, draw_qr, assemble_pdf
"""Low-level pure-stdlib PDF 1.4 writing primitives for AccessFlyer CLI."""

from __future__ import annotations

from accessflyer_qr import encode_qr_matrix

_WIN_ANSI = {
    "\u2018": "'",
    "\u2019": "'",
    "\u201c": '"',
    "\u201d": '"',
    "\u2013": "-",
    "\u2014": "--",
    "\u2026": "...",
    "\u2022": "*",
    "\u00a0": " ",
    "\u00b7": "|",
}


def hex_to_pdf_rgb(hex_color: str) -> str:
    """Convert #RRGGBB hex string to normalized PDF RGB triple."""
    cleaned = hex_color.strip().lstrip("#")
    if len(cleaned) != 6:
        return "0 0 0"
    try:
        r = int(cleaned[0:2], 16) / 255.0
        g = int(cleaned[2:4], 16) / 255.0
        b = int(cleaned[4:6], 16) / 255.0
        return f"{r:.3f} {g:.3f} {b:.3f}"
    except ValueError:
        return "0 0 0"


def safe_ascii(raw: str) -> str:
    """Map typographic punctuation to ASCII equivalents for Helvetica Type1 fonts."""
    out: list[str] = []
    for ch in raw:
        if ch in _WIN_ANSI:
            out.append(_WIN_ANSI[ch])
        elif 0x20 <= ord(ch) <= 0x7E:
            out.append(ch)
        else:
            out.append(" ")
    return "".join(out)


def pdf_str(raw: str) -> str:
    """Escape backslashes and parentheses inside a PDF literal string."""
    return safe_ascii(raw).replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def wrap_chars(raw: str, max_chars: int) -> list[str]:
    """Word-wrap ASCII-safe text to approximately max_chars per line."""
    words = safe_ascii(raw).split()
    if not words:
        return []
    lines: list[str] = []
    cur = ""
    for w in words:
        cand = f"{cur} {w}" if cur else w
        if len(cand) <= max_chars or not cur:
            cur = cand
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def draw_text(
    cmds: list[str], font: str, size: float, x: float, y: float, text: str, rgb: str
) -> None:
    """Append a PDF text drawing command at (x, y)."""
    cmds.append(
        f"{rgb} rg BT /{font} {size:.2f} Tf {x:.2f} {y:.2f} Td ({pdf_str(text)}) Tj ET"
    )


def draw_text_rot90(
    cmds: list[str], font: str, size: float, x: float, y: float, text: str, rgb: str
) -> None:
    """Append a 90-degree rotated PDF text command for tear-off pull-tabs."""
    cmds.append(
        f"q 0 1 -1 0 {x:.2f} {y:.2f} cm {rgb} rg BT /{font} {size:.2f} Tf 0 0 Td ({pdf_str(text)}) Tj ET Q"
    )


def draw_qr(
    cmds: list[str], url: str, x: float, y: float, box: float, fg_hex: str = "#000000"
) -> None:
    """Draw a vector QR code with 4-module quiet zone inside a square box."""
    _, matrix = encode_qr_matrix(url)
    size = len(matrix)
    quiet = 4
    mod = box / (size + quiet * 2)
    cmds.append(
        f"1 1 1 rg 0.1 0.1 0.1 RG 0.75 w {x:.2f} {y:.2f} {box:.2f} {box:.2f} re B"
    )
    cmds.append(f"{hex_to_pdf_rgb(fg_hex)} rg")

    for r, row in enumerate(matrix):
        start = -1
        for c in range(size + 1):
            dark = c < size and row[c]
            if dark and start == -1:
                start = c
            elif not dark and start != -1:
                rx = x + (start + quiet) * mod
                ry = y + box - (r + quiet + 1) * mod
                cmds.append(
                    f"{rx:.2f} {ry:.2f} {(c - start) * mod:.2f} {mod + 0.05:.2f} re f"
                )
                start = -1


def assemble_pdf(width: float, height: float, page_streams: list[bytes]) -> bytes:
    """Assemble one or more page content streams into a valid PDF 1.4 byte buffer."""
    page_count = len(page_streams)
    kids_refs = " ".join(f"{5 + i * 2} 0 R" for i in range(page_count))
    objs = [
        b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
        f"2 0 obj << /Type /Pages /Kids [{kids_refs}] /Count {page_count} >> endobj\n".encode(
            "latin-1"
        ),
        b"3 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
        b"4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj\n",
    ]
    for i, content_bytes in enumerate(page_streams):
        page_num = 5 + i * 2
        stream_num = page_num + 1
        objs.append(
            (
                f"{page_num} 0 obj << /Type /Page /Parent 2 0 R "
                f"/MediaBox [0 0 {width:.2f} {height:.2f}] "
                f"/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> "
                f"/Contents {stream_num} 0 R >> endobj\n"
            ).encode("latin-1")
        )
        objs.append(
            f"{stream_num} 0 obj << /Length {len(content_bytes)} >> stream\n".encode(
                "latin-1"
            )
            + content_bytes
            + b"\nendstream endobj\n"
        )

    buf = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objs:
        offsets.append(len(buf))
        buf.extend(obj)

    xref_pos = len(buf)
    buf.extend(f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n".encode("latin-1"))
    for off in offsets[1:]:
        buf.extend(f"{off:010d} 00000 n \n".encode("latin-1"))
    buf.extend(
        f"trailer << /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode(
            "latin-1"
        )
    )
    return bytes(buf)
