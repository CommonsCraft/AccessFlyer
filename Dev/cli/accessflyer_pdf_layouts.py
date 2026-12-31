#!/usr/bin/env python3
# @module: accessflyer.cli.pdf_layouts
# @purpose: Pure-stdlib PDF 1.4 layout renderers for half-sheet 2-up flyers and rotated tear-off pull-tabs.
# @depends-on: accessflyer_pdf
# @exports: render_tear_off_tabs, render_half_region
"""Extended multi-layout PDF drawing helpers for the AccessFlyer CLI."""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

ACCESS_LABELS_SHORT = {
    "stepFree": "Step-free entrance",
    "asl": "ASL interpreter provided",
    "captions": "Live captions (CART)",
    "largePrint": "Large-print copies available",
    "accessibleRestroom": "Accessible restroom on site",
    "quietSpace": "Low-sensory quiet room",
    "allergenInfo": "Allergen notes listed",
    "bilingual": "Bilingual volunteers available",
    "freeAdmission": "Free to attend",
    "noIdRequired": "No ID required",
}

_ACCENT = "0.11 0.31 0.85"
_INK = "0.06 0.08 0.11"
_MUTED = "0.27 0.31 0.36"


def render_tear_off_tabs(
    cmds: list[str],
    doc: dict[str, Any],
    safe_qr_url: str | None,
    margin: float,
    content_w: float,
    strip_h: float,
    draw_text: Callable[[list[str], str, float, float, float, str, str], None],
    draw_text_rot90: Callable[[list[str], str, float, float, float, str, str], None],
    wrap_chars: Callable[[str, int], list[str]],
    safe_ascii: Callable[[str], str],
) -> None:
    """Draw perforated bottom tear-off pull-tabs with rotated 90-degree labels."""
    top_y = margin + strip_h
    count = max(4, min(8, int(doc.get("tearOffCount", 6) or 6)))
    tab_w = content_w / count

    cmds.append(
        f"q [5 4] 0 d {_MUTED} RG 0.9 w {margin:.2f} {top_y:.2f} m "
        f"{margin + content_w:.2f} {top_y:.2f} l S Q"
    )
    draw_text(
        cmds, "F2", 6.5, margin + content_w - 78, top_y + 3, "TEAR OFF BELOW", _MUTED
    )

    raw_label = str(doc.get("tearOffText", "")).strip() or (
        f"{doc.get('title', 'Flyer')} | {doc.get('footerContact', safe_qr_url or '')}"
    )
    main_line = (wrap_chars(raw_label, 24) or ["Community Flyer"])[0]
    sub_src = safe_qr_url or str(doc.get("footerContact", "")).strip()
    sub_line = safe_ascii(sub_src)[:28] if sub_src else ""

    for i in range(count):
        tx = margin + i * tab_w
        if i > 0:
            cmds.append(
                f"q [4 3] 0 d {_MUTED} RG 0.75 w {tx:.2f} {margin:.2f} m "
                f"{tx:.2f} {top_y:.2f} l S Q"
            )
        cmds.append(f"{_ACCENT} rg {tx + 1:.2f} {top_y - 4:.2f} {tab_w - 2:.2f} 3 re f")
        base_x = tx + tab_w * 0.44
        draw_text_rot90(cmds, "F2", 7.6, base_x, margin + 8, main_line, _INK)
        if sub_line:
            draw_text_rot90(
                cmds, "F1", 5.8, base_x + 10.0, margin + 8, sub_line, _MUTED
            )


def _draw_half_footer(
    cmds: list[str],
    doc: dict[str, Any],
    safe_qr_url: str | None,
    margin: float,
    bottom_y: float,
    qr_box: float,
    qr_fg_hex: str,
    draw_text: Callable[[list[str], str, float, float, float, str, str], None],
    draw_qr: Callable[[list[str], str, float, float, float, str], None],
    wrap_chars: Callable[[str, int], list[str]],
    safe_ascii: Callable[[str], str],
) -> None:
    if safe_qr_url:
        draw_qr(cmds, safe_qr_url, margin, bottom_y + 14, qr_box, qr_fg_hex)
        copy_x = margin + qr_box + 12
        qr_cap = str(doc.get("qrLabel", "")).strip() or "Scan for mobile flyer"
        draw_text(
            cmds,
            "F2",
            8.6,
            copy_x,
            bottom_y + qr_box - 2,
            wrap_chars(qr_cap, 68)[0],
            _INK,
        )
        draw_text(
            cmds,
            "F1",
            7.6,
            copy_x,
            bottom_y + qr_box - 14,
            safe_ascii(safe_qr_url)[:68],
            _ACCENT,
        )
        contact = str(doc.get("footerContact", "")).strip()
        if contact:
            draw_text(
                cmds,
                "F1",
                7.4,
                copy_x,
                bottom_y + 20,
                safe_ascii(contact)[:68],
                _MUTED,
            )

    draw_text(
        cmds,
        "F1",
        6.4,
        margin,
        bottom_y + 3,
        "Made with AccessFlyer (CommonsCraft Software, operated by Miles) | Zero telemetry | MIT AS-IS",
        _MUTED,
    )


def render_half_region(
    cmds: list[str],
    doc: dict[str, Any],
    safe_qr_url: str | None,
    margin: float,
    content_w: float,
    top_y: float,
    bottom_y: float,
    qr_fg_hex: str,
    draw_text: Callable[[list[str], str, float, float, float, str, str], None],
    draw_qr: Callable[[list[str], str, float, float, float, str], None],
    wrap_chars: Callable[[str, int], list[str]],
    safe_ascii: Callable[[str], str],
) -> None:
    """Draw one compact half-sheet flyer copy inside [bottom_y, top_y]."""
    y = top_y
    cmds.append(f"{_ACCENT} rg {margin:.2f} {y - 4:.2f} {content_w:.2f} 4 re f")
    y -= 14

    org = str(doc.get("organization", "")).strip()
    if org:
        draw_text(cmds, "F2", 7.5, margin, y, org.upper(), _ACCENT)
        y -= 11

    for line in wrap_chars(str(doc.get("title", "Untitled Flyer")), 54)[:2]:
        draw_text(cmds, "F2", 14, margin, y - 10, line, _INK)
        y -= 16

    meta_parts = [
        str(doc.get(k, "")).strip()
        for k in ("dateLabel", "location", "costLabel")
        if str(doc.get(k, "")).strip()
    ]
    if meta_parts:
        cmds.append(
            f"0.96 0.97 0.98 rg 0.76 0.78 0.82 RG 0.6 w "
            f"{margin:.2f} {y - 18:.2f} {content_w:.2f} 18 re B"
        )
        draw_text(
            cmds,
            "F1",
            8.2,
            margin + 6,
            y - 12,
            wrap_chars("  |  ".join(meta_parts), 90)[0],
            _INK,
        )
        y -= 28

    qr_box = 54.0
    footer_top = bottom_y + (qr_box + 20 if safe_qr_url else 28)
    for item in [it for it in doc.get("items", []) if isinstance(it, dict)][:4]:
        if y < footer_top + 24:
            break
        heading = str(item.get("heading", "")).strip() or "Untitled item"
        meta = str(item.get("meta", "")).strip()
        full_head = f"{heading} ({meta})" if meta else heading
        draw_text(cmds, "F2", 9, margin, y, wrap_chars(full_head, 78)[0], _INK)
        y -= 11
        body = str(item.get("body", "")).strip()
        if body:
            draw_text(cmds, "F1", 8, margin, y, wrap_chars(body, 92)[0], _MUTED)
            y -= 10
        y -= 4

    access_labels = [
        ACCESS_LABELS_SHORT[k]
        for k in doc.get("accessOptions", [])
        if k in ACCESS_LABELS_SHORT
    ][:4]
    if access_labels and y >= footer_top + 14:
        draw_text(
            cmds,
            "F1",
            7.6,
            margin,
            footer_top + 4,
            wrap_chars("Access: " + " * ".join(access_labels), 96)[0],
            _ACCENT,
        )

    _draw_half_footer(
        cmds,
        doc,
        safe_qr_url,
        margin,
        bottom_y,
        qr_box,
        qr_fg_hex,
        draw_text,
        draw_qr,
        wrap_chars,
        safe_ascii,
    )
