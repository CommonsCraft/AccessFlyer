#!/usr/bin/env python3
# @module: accessflyer.cli.pdf
# @purpose: Pure-stdlib PDF 1.4 writer supporting full-sheet, half-sheet 2-up, and tear-off tab layouts with vector QR codes.
# @depends-on: accessflyer_pdf_layouts, accessflyer_qr
# @exports: ACCESS_LABELS, render_flyer_pdf_bytes
"""Zero-dependency vector PDF 1.4 generator for AccessFlyer CLI exports."""

from __future__ import annotations

from typing import Any

from accessflyer_pdf_layouts import (
    ACCESS_LABELS_SHORT,
    render_half_region,
    render_tear_off_tabs,
)
from accessflyer_qr import encode_qr_matrix

ACCESS_LABELS = ACCESS_LABELS_SHORT
PAPER_SIZES = {"letter": (612.0, 792.0), "a4": (595.28, 841.89)}
MARGIN_PTS = {"standard": 36.0, "generous": 54.0, "wide": 72.0}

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

_ACCENT = "0.11 0.31 0.85"
_INK = "0.06 0.08 0.11"
_MUTED = "0.27 0.31 0.36"


def _hex_to_pdf_rgb(hex_color: str) -> str:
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


def _safe_ascii(raw: str) -> str:
    out: list[str] = []
    for ch in raw:
        if ch in _WIN_ANSI:
            out.append(_WIN_ANSI[ch])
        elif 0x20 <= ord(ch) <= 0x7E:
            out.append(ch)
        else:
            out.append(" ")
    return "".join(out)


def _pdf_str(raw: str) -> str:
    return (
        _safe_ascii(raw).replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    )


def _wrap_chars(raw: str, max_chars: int) -> list[str]:
    words = _safe_ascii(raw).split()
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


def _draw_text(
    cmds: list[str], font: str, size: float, x: float, y: float, text: str, rgb: str
) -> None:
    cmds.append(
        f"{rgb} rg BT /{font} {size:.2f} Tf {x:.2f} {y:.2f} Td ({_pdf_str(text)}) Tj ET"
    )


def _draw_text_rot90(
    cmds: list[str], font: str, size: float, x: float, y: float, text: str, rgb: str
) -> None:
    cmds.append(
        f"q 0 1 -1 0 {x:.2f} {y:.2f} cm {rgb} rg BT /{font} {size:.2f} Tf 0 0 Td ({_pdf_str(text)}) Tj ET Q"
    )


def _draw_qr(
    cmds: list[str], url: str, x: float, y: float, box: float, fg_hex: str = "#000000"
) -> None:
    _, matrix = encode_qr_matrix(url)
    size = len(matrix)
    quiet = 4
    mod = box / (size + quiet * 2)
    cmds.append(
        f"1 1 1 rg 0.1 0.1 0.1 RG 0.75 w {x:.2f} {y:.2f} {box:.2f} {box:.2f} re B"
    )
    cmds.append(f"{_hex_to_pdf_rgb(fg_hex)} rg")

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


def _render_header(
    cmds: list[str],
    doc: dict[str, Any],
    margin: float,
    content_w: float,
    start_y: float,
) -> float:
    y = start_y
    cmds.append(f"{_ACCENT} rg {margin:.2f} {y - 5:.2f} {content_w:.2f} 5 re f")
    y -= 18

    org = str(doc.get("organization", "")).strip()
    if org:
        _draw_text(cmds, "F2", 9, margin, y, org.upper(), _ACCENT)
        y -= 14

    head_chars = max(24, int(content_w / 10.6))
    for line in _wrap_chars(str(doc.get("title", "Untitled Flyer")), head_chars)[:3]:
        _draw_text(cmds, "F2", 19, margin, y - 14, line, _INK)
        y -= 22

    body_chars = max(36, int(content_w / 5.2))
    sub = str(doc.get("subtitle", "")).strip()
    if sub:
        for line in _wrap_chars(sub, body_chars)[:2]:
            _draw_text(cmds, "F1", 10.5, margin, y - 8, line, _MUTED)
            y -= 14

    y -= 10
    meta_rows = [
        ("When:", str(doc.get("dateLabel", "")).strip()),
        ("Where:", str(doc.get("location", "")).strip()),
        ("Cost:", str(doc.get("costLabel", "")).strip()),
    ]
    meta_rows = [(k, v) for k, v in meta_rows if v]
    if meta_rows:
        box_h = len(meta_rows) * 14 + 14
        cmds.append(
            f"0.96 0.97 0.98 rg 0.76 0.78 0.82 RG 0.75 w "
            f"{margin:.2f} {y - box_h:.2f} {content_w:.2f} {box_h:.2f} re B"
        )
        cmds.append(f"{_ACCENT} rg {margin:.2f} {y - box_h:.2f} 4 {box_h:.2f} re f")
        my = y - 16
        for label, val in meta_rows:
            _draw_text(cmds, "F2", 9.5, margin + 12, my, label, _INK)
            _draw_text(
                cmds,
                "F1",
                9.5,
                margin + 52,
                my,
                _wrap_chars(val, body_chars - 8)[0],
                _INK,
            )
            my -= 14
        y -= box_h + 14

    return y


def _render_items(
    cmds: list[str],
    doc: dict[str, Any],
    margin: float,
    content_w: float,
    start_y: float,
    floor_y: float,
) -> float:
    y = start_y
    body_chars = max(36, int(content_w / 5.2))
    sec = "MENU ITEMS" if doc.get("mode") == "menu" else "SCHEDULE & DETAILS"
    _draw_text(cmds, "F2", 9, margin, y, sec, _ACCENT)
    cmds.append(
        f"0.76 0.78 0.82 RG 0.75 w {margin:.2f} {y - 4:.2f} m "
        f"{margin + content_w:.2f} {y - 4:.2f} l S"
    )
    y -= 17

    for item in doc.get("items", []):
        if not isinstance(item, dict) or y < floor_y:
            break
        heading = str(item.get("heading", "")).strip() or "Untitled item"
        meta = str(item.get("meta", "")).strip()
        head_text = f"{heading} ({meta})" if meta else heading
        for line in _wrap_chars(head_text, max(28, int(content_w / 5.7)))[:2]:
            _draw_text(cmds, "F2", 10.5, margin, y, line, _INK)
            y -= 13

        for line in _wrap_chars(str(item.get("body", "")).strip(), body_chars)[:2]:
            _draw_text(cmds, "F1", 9.2, margin, y, line, _MUTED)
            y -= 12

        tags = [str(t).strip() for t in item.get("tags", []) if str(t).strip()]
        if tags:
            _draw_text(cmds, "F2", 8.0, margin, y, "  |  ".join(tags), _ACCENT)
            y -= 11
        y -= 6

    return y


def _render_footer_blocks(
    cmds: list[str],
    doc: dict[str, Any],
    safe_qr_url: str | None,
    margin: float,
    body_bottom: float,
    content_w: float,
    y: float,
    footer_reserve: float,
    qr_fg_hex: str,
) -> None:
    body_chars = max(36, int(content_w / 5.2))
    access_labels = [
        ACCESS_LABELS[k] for k in doc.get("accessOptions", []) if k in ACCESS_LABELS
    ]
    custom_note = str(doc.get("accessNoteCustom", "")).strip()
    if access_labels or custom_note:
        joined = " -- ".join(p for p in (" * ".join(access_labels), custom_note) if p)
        lines = _wrap_chars(joined, body_chars)[:3]
        box_h = max(38.0, len(lines) * 11.5 + 20)
        ay_top = min(y, body_bottom + footer_reserve + 60)
        cmds.append(
            f"0.96 0.97 0.98 rg 0.76 0.78 0.82 RG 0.75 w "
            f"{margin:.2f} {ay_top - box_h:.2f} {content_w:.2f} {box_h:.2f} re B"
        )
        _draw_text(
            cmds,
            "F2",
            8.2,
            margin + 10,
            ay_top - 13,
            "ACCESSIBILITY & VISITOR NOTES",
            _ACCENT,
        )
        ay = ay_top - 25
        for line in lines:
            _draw_text(cmds, "F1", 8.8, margin + 10, ay, line, _INK)
            ay -= 11.5

    if safe_qr_url:
        ft = body_bottom + footer_reserve - 12
        qr_box = 74.0
        _draw_qr(cmds, safe_qr_url, margin, ft - qr_box, qr_box, qr_fg_hex)
        copy_x = margin + qr_box + 14
        copy_w = body_chars - 16
        qr_cap = str(doc.get("qrLabel", "")).strip() or "Scan for mobile-readable flyer"
        _draw_text(
            cmds, "F2", 10, copy_x, ft - 18, _wrap_chars(qr_cap, copy_w)[0], _INK
        )
        _draw_text(
            cmds, "F1", 8.6, copy_x, ft - 34, _safe_ascii(safe_qr_url)[:70], _ACCENT
        )
        contact = str(doc.get("footerContact", "")).strip()
        if contact:
            _draw_text(
                cmds,
                "F1",
                8.3,
                copy_x,
                ft - qr_box + 8,
                _safe_ascii(contact)[:72],
                _MUTED,
            )

    _draw_text(
        cmds,
        "F1",
        7.4,
        margin,
        body_bottom + 4,
        "Made with AccessFlyer (CommonsCraft Software, operated by Miles) | Zero telemetry | MIT AS-IS",
        _MUTED,
    )


def _assemble_pdf(width: float, height: float, content_bytes: bytes) -> bytes:
    objs = [
        b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
        b"2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
        (
            f"3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 {width:.2f} {height:.2f}] "
            "/Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >> endobj\n"
        ).encode("latin-1"),
        b"4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
        b"5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj\n",
        (
            f"6 0 obj << /Length {len(content_bytes)} >> stream\n".encode("latin-1")
            + content_bytes
            + b"\nendstream endobj\n"
        ),
    ]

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


def render_flyer_pdf_bytes(
    doc: dict[str, Any], safe_qr_url: str | None, qr_fg_hex: str = "#000000"
) -> bytes:
    """Build a single-page PDF 1.4 buffer for full-sheet, half-sheet 2-up, or tear-off tab layouts."""
    width, height = PAPER_SIZES.get(
        str(doc.get("paperSize", "letter")), PAPER_SIZES["letter"]
    )
    margin = MARGIN_PTS.get(
        str(doc.get("marginPreset", "generous")), MARGIN_PTS["generous"]
    )
    layout = str(doc.get("layoutPreset", "full-sheet"))
    cmds: list[str] = []

    if layout == "half-sheet-2up":
        mid_y = height / 2.0
        half_margin = min(margin, 36.0)
        half_w = width - half_margin * 2
        render_half_region(
            cmds,
            doc,
            safe_qr_url,
            half_margin,
            half_w,
            height - half_margin,
            mid_y + 12,
            qr_fg_hex,
            _draw_text,
            _draw_qr,
            _wrap_chars,
            _safe_ascii,
        )
        cmds.append(
            f"q [5 4] 0 d {_MUTED} RG 0.75 w 18 {mid_y:.2f} m {width - 18:.2f} {mid_y:.2f} l S Q"
        )
        _draw_text(
            cmds,
            "F2",
            6.2,
            width / 2.0 - 54,
            mid_y + 2,
            "CUT HERE - HALF-SHEET (2-UP)",
            _MUTED,
        )
        render_half_region(
            cmds,
            doc,
            safe_qr_url,
            half_margin,
            half_w,
            mid_y - 12,
            half_margin,
            qr_fg_hex,
            _draw_text,
            _draw_qr,
            _wrap_chars,
            _safe_ascii,
        )
        return _assemble_pdf(width, height, "\n".join(cmds).encode("latin-1"))

    content_w = width - margin * 2
    tear_reserve = 112.0 if layout == "tear-off-tabs" else 0.0
    body_bottom = margin + (tear_reserve + 10.0 if tear_reserve > 0 else 0.0)
    footer_reserve = 112.0 if safe_qr_url else 42.0

    y = _render_header(cmds, doc, margin, content_w, height - margin)
    y = _render_items(
        cmds, doc, margin, content_w, y, body_bottom + footer_reserve + 70.0
    )
    _render_footer_blocks(
        cmds,
        doc,
        safe_qr_url,
        margin,
        body_bottom,
        content_w,
        y,
        footer_reserve,
        qr_fg_hex,
    )
    if layout == "tear-off-tabs":
        render_tear_off_tabs(
            cmds,
            doc,
            safe_qr_url,
            margin,
            content_w,
            tear_reserve - 4.0,
            _draw_text,
            _draw_text_rot90,
            _wrap_chars,
            _safe_ascii,
        )

    return _assemble_pdf(width, height, "\n".join(cmds).encode("latin-1"))
