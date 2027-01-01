#!/usr/bin/env python3
# @module: accessflyer.cli.pdf
# @purpose: Pure-stdlib PDF 1.4 layout engine for full-sheet, multi-page, half-sheet 2-up, and tear-off tab flyers.
# @depends-on: accessflyer_pdf_layouts, accessflyer_pdf_writer
# @exports: ACCESS_LABELS, render_flyer_pdf_bytes
"""Zero-dependency vector PDF 1.4 generator for AccessFlyer CLI exports."""

from __future__ import annotations

from typing import Any

from accessflyer_pdf_layouts import (
    ACCESS_LABELS_SHORT,
    render_half_region,
    render_tear_off_tabs,
)
from accessflyer_pdf_writer import (
    assemble_pdf,
    draw_qr,
    draw_text,
    draw_text_rot90,
    safe_ascii,
    wrap_chars,
)

ACCESS_LABELS = ACCESS_LABELS_SHORT
PAPER_SIZES = {"letter": (612.0, 792.0), "a4": (595.28, 841.89)}
MARGIN_PTS = {"standard": 36.0, "generous": 54.0, "wide": 72.0}

_ACCENT = "0.11 0.31 0.85"
_INK = "0.06 0.08 0.11"
_MUTED = "0.27 0.31 0.36"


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
        draw_text(cmds, "F2", 9, margin, y, org.upper(), _ACCENT)
        y -= 14

    head_chars = max(24, int(content_w / 10.6))
    for line in wrap_chars(str(doc.get("title", "Untitled Flyer")), head_chars)[:3]:
        draw_text(cmds, "F2", 19, margin, y - 14, line, _INK)
        y -= 22

    body_chars = max(36, int(content_w / 5.2))
    sub = str(doc.get("subtitle", "")).strip()
    if sub:
        for line in wrap_chars(sub, body_chars)[:2]:
            draw_text(cmds, "F1", 10.5, margin, y - 8, line, _MUTED)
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
            draw_text(cmds, "F2", 9.5, margin + 12, my, label, _INK)
            draw_text(
                cmds,
                "F1",
                9.5,
                margin + 52,
                my,
                wrap_chars(val, body_chars - 8)[0],
                _INK,
            )
            my -= 14
        y -= box_h + 14

    return y


def _render_continuation_header(
    cmds: list[str], doc: dict[str, Any], margin: float, content_w: float, height: float
) -> float:
    y = height - margin
    cmds.append(f"{_ACCENT} rg {margin:.2f} {y - 4:.2f} {content_w:.2f} 4 re f")
    y -= 16
    title = f"{str(doc.get('title', 'Untitled Flyer')).strip() or 'Untitled Flyer'} (continued)"
    draw_text(cmds, "F2", 11, margin, y, wrap_chars(title, 64)[0], _INK)
    y -= 14
    cmds.append(
        f"0.76 0.78 0.82 RG 0.6 w {margin:.2f} {y + 4:.2f} m "
        f"{margin + content_w:.2f} {y + 4:.2f} l S"
    )
    return y - 10


def _render_items(
    pages: list[list[str]],
    doc: dict[str, Any],
    margin: float,
    content_w: float,
    height: float,
    start_y: float,
    floor_y: float,
    allow_multipage: bool,
) -> float:
    y = start_y
    cmds = pages[-1]
    body_chars = max(36, int(content_w / 5.2))
    sec = "MENU ITEMS" if doc.get("mode") == "menu" else "SCHEDULE & DETAILS"
    draw_text(cmds, "F2", 9, margin, y, sec, _ACCENT)
    cmds.append(
        f"0.76 0.78 0.82 RG 0.75 w {margin:.2f} {y - 4:.2f} m "
        f"{margin + content_w:.2f} {y - 4:.2f} l S"
    )
    y -= 17

    for item in doc.get("items", []):
        if not isinstance(item, dict):
            continue
        if y < floor_y:
            if not allow_multipage:
                break
            cmds = []
            pages.append(cmds)
            y = _render_continuation_header(cmds, doc, margin, content_w, height)
        heading = str(item.get("heading", "")).strip() or "Untitled item"
        meta = str(item.get("meta", "")).strip()
        head_text = f"{heading} ({meta})" if meta else heading
        for line in wrap_chars(head_text, max(28, int(content_w / 5.7)))[:2]:
            draw_text(cmds, "F2", 10.5, margin, y, line, _INK)
            y -= 13

        for line in wrap_chars(str(item.get("body", "")).strip(), body_chars)[:2]:
            draw_text(cmds, "F1", 9.2, margin, y, line, _MUTED)
            y -= 12

        tags = [str(t).strip() for t in item.get("tags", []) if str(t).strip()]
        if tags:
            draw_text(cmds, "F2", 8.0, margin, y, "  |  ".join(tags), _ACCENT)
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
        lines = wrap_chars(joined, body_chars)[:3]
        box_h = max(38.0, len(lines) * 11.5 + 20)
        ay_top = min(y, body_bottom + footer_reserve + 60)
        cmds.append(
            f"0.96 0.97 0.98 rg 0.76 0.78 0.82 RG 0.75 w "
            f"{margin:.2f} {ay_top - box_h:.2f} {content_w:.2f} {box_h:.2f} re B"
        )
        draw_text(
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
            draw_text(cmds, "F1", 8.8, margin + 10, ay, line, _INK)
            ay -= 11.5

    if safe_qr_url:
        ft = body_bottom + footer_reserve - 12
        qr_box = 74.0
        draw_qr(cmds, safe_qr_url, margin, ft - qr_box, qr_box, qr_fg_hex)
        copy_x = margin + qr_box + 14
        copy_w = body_chars - 16
        qr_cap = str(doc.get("qrLabel", "")).strip() or "Scan for mobile-readable flyer"
        draw_text(cmds, "F2", 10, copy_x, ft - 18, wrap_chars(qr_cap, copy_w)[0], _INK)
        draw_text(
            cmds, "F1", 8.6, copy_x, ft - 34, safe_ascii(safe_qr_url)[:70], _ACCENT
        )
        contact = str(doc.get("footerContact", "")).strip()
        if contact:
            draw_text(
                cmds,
                "F1",
                8.3,
                copy_x,
                ft - qr_box + 8,
                safe_ascii(contact)[:72],
                _MUTED,
            )

    draw_text(
        cmds,
        "F1",
        7.4,
        margin,
        body_bottom + 4,
        "Made with AccessFlyer (CommonsCraft Software, operated by Miles) | Zero telemetry | MIT AS-IS",
        _MUTED,
    )


def render_flyer_pdf_bytes(
    doc: dict[str, Any], safe_qr_url: str | None, qr_fg_hex: str = "#000000"
) -> bytes:
    """Build a vector PDF 1.4 buffer for full-sheet, multi-page, half-sheet 2-up, or tear-off tab layouts."""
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
            draw_text,
            draw_qr,
            wrap_chars,
            safe_ascii,
        )
        cmds.append(
            f"q [5 4] 0 d {_MUTED} RG 0.75 w 18 {mid_y:.2f} m {width - 18:.2f} {mid_y:.2f} l S Q"
        )
        draw_text(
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
            draw_text,
            draw_qr,
            wrap_chars,
            safe_ascii,
        )
        return assemble_pdf(width, height, ["\n".join(cmds).encode("latin-1")])

    content_w = width - margin * 2
    tear_reserve = 112.0 if layout == "tear-off-tabs" else 0.0
    body_bottom = margin + (tear_reserve + 10.0 if tear_reserve > 0 else 0.0)
    footer_reserve = 112.0 if safe_qr_url else 42.0
    allow_multipage = bool(doc.get("allowMultiPage", False))
    pages: list[list[str]] = [cmds]

    y = _render_header(pages[0], doc, margin, content_w, height - margin)
    item_floor = (
        margin + 70.0 if allow_multipage else body_bottom + footer_reserve + 70.0
    )
    y = _render_items(
        pages, doc, margin, content_w, height, y, item_floor, allow_multipage
    )
    if allow_multipage and y < body_bottom + footer_reserve + 64.0:
        pages.append([])
        y = _render_continuation_header(pages[-1], doc, margin, content_w, height)
    _render_footer_blocks(
        pages[-1],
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
            pages[-1],
            doc,
            safe_qr_url,
            margin,
            content_w,
            tear_reserve - 4.0,
            draw_text,
            draw_text_rot90,
            wrap_chars,
            safe_ascii,
        )

    if len(pages) > 1:
        for idx, p_cmds in enumerate(pages):
            label = f"Page {idx + 1} of {len(pages)}"
            draw_text(
                p_cmds,
                "F1",
                7.6,
                width - margin - len(label) * 3.8,
                max(14.0, margin - 14.0),
                label,
                _MUTED,
            )

    return assemble_pdf(width, height, ["\n".join(p).encode("latin-1") for p in pages])
