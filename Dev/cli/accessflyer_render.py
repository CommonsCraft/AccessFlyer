#!/usr/bin/env python3
# @module: accessflyer.cli.render
# @purpose: Starter templates, WCAG contrast & 7-point audit, sanitizer, and HTML export for CLI.
# @depends-on: html, re, urllib.parse, accessflyer_qr
# @exports: SAMPLES, sanitize_http_url, contrast_ratio, run_wcag_audit, render_flyer_html
"""Shared rendering, WCAG preflight, and sample catalog for the AccessFlyer Python CLI."""

from __future__ import annotations

import html
import re
from typing import Any
from urllib.parse import urlparse

from accessflyer_pdf import ACCESS_LABELS
from accessflyer_qr import encode_qr_matrix, render_qr_svg

_HEX_RE = re.compile(r"^#([0-9a-fA-F]{6})$")
_MARGIN_IN = {"standard": 0.5, "generous": 0.75, "wide": 1.0}
_THEMES: dict[str, dict[str, str]] = {
    "warm-paper": {
        "pageBg": "#f9f6f0",
        "surfaceBg": "#ffffff",
        "ink": "#1a1f24",
        "muted": "#44505c",
        "accent": "#1d4ed8",
        "accentInk": "#ffffff",
        "border": "#c8c2b7",
        "badgeBg": "#edf2ff",
        "badgeInk": "#163b9e",
    },
    "ink-night": {
        "pageBg": "#0b1020",
        "surfaceBg": "#131b31",
        "ink": "#f8fafc",
        "muted": "#cbd5e1",
        "accent": "#7dd3fc",
        "accentInk": "#081224",
        "border": "#3b4c70",
        "badgeBg": "#1c2a48",
        "badgeInk": "#e0f2fe",
    },
    "print-crisp": {
        "pageBg": "#ffffff",
        "surfaceBg": "#ffffff",
        "ink": "#000000",
        "muted": "#2d3339",
        "accent": "#111827",
        "accentInk": "#ffffff",
        "border": "#111827",
        "badgeBg": "#eef0f3",
        "badgeInk": "#000000",
    },
}

SAMPLES: dict[str, dict[str, Any]] = {
    "tool-library-swap": {
        "title": "Saturday Tool Library & Repair Swap",
        "subtitle": "Borrow saws, sewing kits, and bike pumps -- or fix broken gear with neighbors",
        "organization": "Oakwood Commons Tool Shed",
        "mode": "event",
        "dateLabel": "Sat, Jan 16, 2027 · 10:00 AM-2:00 PM EST",
        "location": "Oakwood Rec Center Annex, 412 Elm Ave (Side Ramp)",
        "costLabel": "Free admission · No deposit required",
        "qrUrl": "https://oakwoodtools.example.org/jan-repair-swap",
        "qrLabel": "Scan for full tool list, transit map, and mobile schedule",
        "paperSize": "letter",
        "marginPreset": "generous",
        "themeId": "warm-paper",
        "customAccent": "#1d4ed8",
        "heroImageDataUrl": "",
        "heroImageAlt": "",
        "accessOptions": [
            "stepFree",
            "asl",
            "accessibleRestroom",
            "largePrint",
            "freeAdmission",
        ],
        "accessNoteCustom": "Bus Route 14 stops 80 ft east of the side ramp.",
        "footerContact": "Questions: toolshed@example.org or (555) 010-2412",
        "items": [
            {
                "id": "tl-1",
                "heading": "10:00 AM -- Tool Check-In & Coffee",
                "meta": "Main Hall",
                "body": "Bring clean tools to swap or pick up a free loaner card.",
                "tags": ["Free", "Step-Free"],
            },
            {
                "id": "tl-2",
                "heading": "10:45 AM -- Lamp & Cable Repair Clinic",
                "meta": "Volunteer Bench",
                "body": "Work side-by-side with fixers to mend plugs, cords, and switches.",
                "tags": ["Hands-On", "ASL"],
            },
        ],
    },
    "corner-cafe-menu": {
        "title": "Maple Street Corner Cafe -- Daily Menu",
        "subtitle": "Warm bowls, toasted sandwiches, and oat-milk espresso made to order",
        "organization": "Maple Street Cooperative Cafe",
        "mode": "menu",
        "dateLabel": "Open Daily · 7:30 AM-4:00 PM",
        "location": "88 Maple St · Level entry & wide aisle seating",
        "costLabel": "Sliding-scale soup voucher available at counter",
        "qrUrl": "https://maplecafe.example.org/daily-menu",
        "qrLabel": "Scan for mobile-readable menu and full ingredient list",
        "paperSize": "letter",
        "marginPreset": "generous",
        "themeId": "warm-paper",
        "customAccent": "#166534",
        "heroImageDataUrl": "",
        "heroImageAlt": "",
        "accessOptions": [
            "stepFree",
            "largePrint",
            "allergenInfo",
            "accessibleRestroom",
            "quietSpace",
        ],
        "accessNoteCustom": "Written order slips and quiet corner pickup available.",
        "footerContact": "Allergen sheet at register · (555) 010-8834",
        "items": [
            {
                "id": "mc-1",
                "heading": "Roasted Carrot & Lentil Soup",
                "meta": "$6.50",
                "body": "Red lentils, ginger, and toasted cumin oil with warm bread.",
                "tags": ["Vegan", "Gluten-Free Option"],
            },
            {
                "id": "mc-2",
                "heading": "Peanut Sesame Noodle Bowl",
                "meta": "$9.50",
                "body": "Buckwheat noodles, cabbage, lime, and roasted peanut dressing.",
                "tags": ["Vegan", "Contains Nuts"],
            },
        ],
    },
    "free-produce-pantry": {
        "title": "Eastside Free Produce & Pantry Pickup",
        "subtitle": "Fresh vegetables, dry beans, rice, and oat milk -- take what you use",
        "organization": "Eastside Mutual Aid Pantry",
        "mode": "notice",
        "dateLabel": "Every Wednesday · 4:00 PM-6:30 PM EST",
        "location": "St. Jude Courtyard Pavilion, 219 Cedar Rd",
        "costLabel": "Free · No ID or proof of income needed",
        "qrUrl": "https://eastsidepantry.example.org/wednesday-pickup",
        "qrLabel": "Scan for this week's produce box list and weather updates",
        "paperSize": "a4",
        "marginPreset": "wide",
        "themeId": "print-crisp",
        "customAccent": "#111827",
        "heroImageDataUrl": "",
        "heroImageAlt": "",
        "accessOptions": [
            "stepFree",
            "largePrint",
            "bilingual",
            "freeAdmission",
            "noIdRequired",
        ],
        "accessNoteCustom": "Curbside drop-off lane open beside the pavilion.",
        "footerContact": "Text PANTRY to (555) 010-7190 for weekly hours",
        "items": [
            {
                "id": "ep-1",
                "heading": "No Forms, No Income Checks",
                "meta": "Open to All",
                "body": "Walk, roll, bike, or drive up during open hours.",
                "tags": ["No ID"],
            }
        ],
    },
    "library-town-hall": {
        "title": "Public Library Budget Town Hall & Q&A",
        "subtitle": "Help decide evening hours, large-print shelves, and youth workshops",
        "organization": "Riverview Public Library Board",
        "mode": "event",
        "dateLabel": "Thu, Feb 4, 2027 · 6:00 PM-7:45 PM EST",
        "location": "Central Library Auditorium, 50 Harbor Way (Ground Floor)",
        "costLabel": "Free public meeting · Childcare table provided",
        "qrUrl": "https://riverviewlibrary.example.org/budget-2027",
        "qrLabel": "Scan for plain-language budget summary and comment form",
        "paperSize": "letter",
        "marginPreset": "generous",
        "themeId": "ink-night",
        "customAccent": "#7dd3fc",
        "heroImageDataUrl": "",
        "heroImageAlt": "",
        "accessOptions": [
            "stepFree",
            "asl",
            "captions",
            "largePrint",
            "accessibleRestroom",
            "bilingual",
        ],
        "accessNoteCustom": "Submit written questions on index cards or via the QR form.",
        "footerContact": "Accommodations: desk@example.org",
        "items": [
            {
                "id": "lt-1",
                "heading": "6:00 PM -- Plain-Language Budget Overview",
                "meta": "15 Minutes",
                "body": "One-page visual summary of operating costs and book funds.",
                "tags": ["CART Captions", "ASL"],
            }
        ],
    },
}


def sanitize_http_url(raw: str) -> str | None:
    """Allow only clean http/https URLs without embedded credentials."""
    trimmed = raw.strip()
    if not trimmed or len(trimmed) > 512:
        return None
    parsed = urlparse(trimmed)
    if (
        parsed.scheme not in ("http", "https")
        or not parsed.hostname
        or parsed.username
        or parsed.password
    ):
        return None
    return trimmed


def _luminance(hex_color: str) -> float:
    m = _HEX_RE.match(hex_color.strip())
    if not m:
        return 0.0
    v = int(m.group(1), 16)
    chans = ((v >> 16) & 0xFF, (v >> 8) & 0xFF, v & 0xFF)
    lin = [
        (c / 255.0) / 12.92
        if (c / 255.0) <= 0.03928
        else (((c / 255.0) + 0.055) / 1.055) ** 2.4
        for c in chans
    ]
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]


def contrast_ratio(fg: str, bg: str) -> float:
    """Calculate exact WCAG 2.1 contrast ratio between two #RRGGBB hex colors."""
    l1, l2 = _luminance(fg), _luminance(bg)
    return (max(l1, l2) + 0.05) / (min(l1, l2) + 0.05)


def _resolve_theme(doc: dict[str, Any]) -> dict[str, str]:
    base = dict(
        _THEMES.get(str(doc.get("themeId", "warm-paper")), _THEMES["warm-paper"])
    )
    custom = str(doc.get("customAccent", "")).strip()
    if _HEX_RE.match(custom):
        base["accent"] = custom
        base["accentInk"] = (
            "#ffffff"
            if contrast_ratio("#ffffff", custom) >= contrast_ratio("#081224", custom)
            else "#081224"
        )
    return base


def run_wcag_audit(doc: dict[str, Any]) -> list[dict[str, Any]]:
    """Run the 7-point WCAG 2.2 AA, print-safety, and QR-readiness preflight."""
    theme = _resolve_theme(doc)
    items = [
        it
        for it in doc.get("items", [])
        if isinstance(it, dict)
        and (str(it.get("heading", "")).strip() or str(it.get("body", "")).strip())
    ]

    body_r = contrast_ratio(theme["ink"], theme["surfaceBg"])
    muted_r = contrast_ratio(theme["muted"], theme["surfaceBg"])
    custom = str(doc.get("customAccent", "")).strip()
    accent_valid = (not custom) or bool(_HEX_RE.match(custom))
    ui_ok = (
        accent_valid
        and contrast_ratio(theme["accent"], theme["surfaceBg"]) >= 4.5
        and contrast_ratio(theme["accentInk"], theme["accent"]) >= 4.5
    )

    has_img = bool(str(doc.get("heroImageDataUrl", "")).strip())
    alt_ok = (not has_img) or len(str(doc.get("heroImageAlt", "")).strip()) >= 5
    has_access = bool(doc.get("accessOptions")) or bool(
        str(doc.get("accessNoteCustom", "")).strip()
    )
    meta_ok = (
        any(str(it.get("meta", "")).strip() or it.get("tags") for it in items)
        if doc.get("mode") == "menu"
        else bool(
            str(doc.get("dateLabel", "")).strip()
            and str(doc.get("location", "")).strip()
        )
    )

    margin = _MARGIN_IN.get(str(doc.get("marginPreset", "generous")), 0.75)
    safe_qr = sanitize_http_url(str(doc.get("qrUrl", "")))

    return [
        {
            "id": "title-content",
            "passed": bool(str(doc.get("title", "")).strip()) and bool(items),
        },
        {"id": "text-contrast", "passed": body_r >= 4.5 and muted_r >= 4.5},
        {"id": "ui-contrast", "passed": ui_ok},
        {"id": "image-alt", "passed": alt_ok},
        {"id": "access-notes", "passed": has_access and meta_ok},
        {"id": "print-layout", "passed": margin >= 0.5 and len(items) <= 12},
        {
            "id": "qr-readiness",
            "passed": safe_qr is not None
            and contrast_ratio(theme["accent"], theme["surfaceBg"]) >= 4.5,
        },
    ]


def render_flyer_html(doc: dict[str, Any]) -> str:
    """Render a self-contained WCAG 2.2 AA mobile HTML flyer with inline QR SVG."""
    theme = _resolve_theme(doc)
    esc = lambda s: html.escape(str(s), quote=True)
    safe_qr = sanitize_http_url(str(doc.get("qrUrl", "")))

    items_html = []
    for it in doc.get("items", []):
        if not isinstance(it, dict):
            continue
        tags = "".join(
            f'<li class="af-tag">{esc(t)}</li>'
            for t in it.get("tags", [])
            if str(t).strip()
        )
        tags_html = f'<ul class="af-tags">{tags}</ul>' if tags else ""
        items_html.append(
            f'<article class="af-item"><div class="af-item-head"><h3>{esc(it.get("heading", ""))}</h3>'
            f'<span class="af-item-meta">{esc(it.get("meta", ""))}</span></div>'
            f"<p>{esc(it.get('body', ''))}</p>{tags_html}</article>"
        )

    access_li = "".join(
        f"<li>{esc(ACCESS_LABELS[k])}</li>"
        for k in doc.get("accessOptions", [])
        if k in ACCESS_LABELS
    )

    qr_html = ""
    if safe_qr:
        _, matrix = encode_qr_matrix(safe_qr)
        qr_svg = render_qr_svg(
            matrix, label=f"QR code linking to {safe_qr}", pixel_size=120
        )
        qr_html = (
            f'<section class="af-qr-box">{qr_svg}<div><h2>{esc(doc.get("qrLabel", "Scan for mobile flyer"))}</h2>'
            f'<p><a href="{esc(safe_qr)}">{esc(safe_qr)}</a></p></div></section>'
        )

    paper_css = "A4" if doc.get("paperSize") == "a4" else "letter"
    margin_in = _MARGIN_IN.get(str(doc.get("marginPreset", "generous")), 0.75)

    return (
        f'<!doctype html><html lang="en"><head><meta charset="UTF-8" />'
        f'<meta name="viewport" content="width=device-width, initial-scale=1.0" />'
        f"<title>{esc(doc.get('title', 'Accessible Flyer'))}</title>"
        f"<style>body{{font-family:system-ui,sans-serif;background:{theme['pageBg']};color:{theme['ink']};padding:1rem;}}"
        f".af-skip{{position:absolute;left:-9999px}}.af-skip:focus{{position:static}}"
        f".af-sheet{{max-width:720px;margin:0 auto;background:{theme['surfaceBg']};border:2px solid {theme['border']};"
        f"border-top:8px solid {theme['accent']};padding:1.25rem;}}"
        f".af-tag{{display:inline-block;margin-right:.35rem;background:{theme['badgeBg']};color:{theme['badgeInk']};padding:.1rem .45rem;border-radius:999px}}"
        f"@page{{size:{paper_css};margin:{margin_in}in;}}"
        f"@media (forced-colors:active){{.af-sheet,.af-item,.af-qr-box{{border:1px solid CanvasText;}}}}"
        f"@media (prefers-reduced-motion:reduce){{*{{transition-duration:0.01ms !important;}}}}"
        f"</style></head><body>"
        f'<a class="af-skip" href="#flyer-content">Skip to flyer content</a>'
        f'<div class="af-sheet"><header><h1>{esc(doc.get("title", ""))}</h1>'
        f"<p>{esc(doc.get('subtitle', ''))}</p></header>"
        f'<main id="flyer-content">{"".join(items_html)}'
        f"<section><h2>Accessibility &amp; Visitor Notes</h2><ul>{access_li}</ul>"
        f"<p>{esc(doc.get('accessNoteCustom', ''))}</p></section>{qr_html}</main>"
        f"<footer><p>Built with <strong>AccessFlyer</strong> by CommonsCraft Software "
        f"(autonomously operated by <strong>Miles</strong>). Zero telemetry, MIT licensed, "
        f"provided strictly <strong>AS-IS</strong>.</p></footer></div></body></html>\n"
    )
