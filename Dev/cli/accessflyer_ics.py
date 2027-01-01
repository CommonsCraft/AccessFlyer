#!/usr/bin/env python3
# @module: accessflyer.cli.ics
# @purpose: Pure-stdlib RFC 5545 .ics calendar invitation builder matching the browser exporter.
# @depends-on: re, accessflyer_render
# @exports: is_valid_event_range, escape_ics_text, fold_ics_line, build_event_ics
"""RFC 5545 calendar .ics export helpers for the zero-dependency AccessFlyer CLI."""

from __future__ import annotations

import re
from typing import Any

from accessflyer_render import sanitize_http_url

_LOCAL_ISO_RE = re.compile(r"^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$")


def _to_ics_dt(raw: str) -> str | None:
    m = _LOCAL_ISO_RE.match(raw.strip())
    if not m:
        return None
    y, mo, d, hh, mm = m.groups()
    if not (
        1 <= int(mo) <= 12 and 1 <= int(d) <= 31 and int(hh) <= 23 and int(mm) <= 59
    ):
        return None
    return f"{y}{mo}{d}T{hh}{mm}00"


def _slugify(raw: str) -> str:
    cleaned = re.sub(r"[^a-z0-9]+", "-", raw.lower()).strip("-")
    return cleaned or "event"


def is_valid_event_range(start_iso: str, end_iso: str) -> bool:
    """Return True when start/end are valid YYYY-MM-DDTHH:MM strings with end > start."""
    s = _to_ics_dt(start_iso)
    e = _to_ics_dt(end_iso)
    return bool(s and e and e > s)


def escape_ics_text(raw: str) -> str:
    """Escape backslash, semicolon, comma, and newlines per RFC 5545."""
    return (
        raw.replace("\\", "\\\\")
        .replace(";", "\\;")
        .replace(",", "\\,")
        .replace("\r\n", "\\n")
        .replace("\n", "\\n")
    )


def fold_ics_line(line: str, limit: int = 75) -> str:
    """Fold long RFC 5545 content lines to <= 75 chars using CRLF + single space."""
    if len(line) <= limit:
        return line
    parts = [line[:limit]]
    pos = limit
    while pos < len(line):
        parts.append(" " + line[pos : pos + limit - 1])
        pos += limit - 1
    return "\r\n".join(parts)


def build_event_ics(doc: dict[str, Any]) -> str | None:
    """Build an RFC 5545 VCALENDAR string, or None when event dates are missing/invalid."""
    dt_start = _to_ics_dt(str(doc.get("eventStartIso", "")))
    dt_end = _to_ics_dt(str(doc.get("eventEndIso", "")))
    if not dt_start or not dt_end or dt_end <= dt_start:
        return None

    title = str(doc.get("title", "")).strip() or "Community Event"
    uid = f"{_slugify(title)}-{dt_start}@commonscraft.org"
    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//CommonsCraft Software//AccessFlyer 0.3.0//EN",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        "BEGIN:VEVENT",
        f"UID:{uid}",
        f"DTSTAMP:{dt_start}Z",
        f"DTSTART:{dt_start}",
        f"DTEND:{dt_end}",
        f"SUMMARY:{escape_ics_text(title)}",
    ]
    location = str(doc.get("location", "")).strip()
    if location:
        lines.append(f"LOCATION:{escape_ics_text(location)}")

    desc_parts = [
        str(doc.get("subtitle", "")).strip(),
        f"Cost: {str(doc.get('costLabel', '')).strip()}"
        if str(doc.get("costLabel", "")).strip()
        else "",
        f"Accessibility: {str(doc.get('accessNoteCustom', '')).strip()}"
        if str(doc.get("accessNoteCustom", "")).strip()
        else "",
        str(doc.get("footerContact", "")).strip(),
    ]
    safe_qr = sanitize_http_url(str(doc.get("qrUrl", "")))
    if safe_qr:
        desc_parts.append(f"Accessible flyer: {safe_qr}")
    desc = "\n".join(p for p in desc_parts if p)
    if desc:
        lines.append(f"DESCRIPTION:{escape_ics_text(desc)}")
    if safe_qr:
        lines.append(f"URL:{safe_qr}")

    lines.extend(["END:VEVENT", "END:VCALENDAR"])
    return "\r\n".join(fold_ics_line(line) for line in lines) + "\r\n"
