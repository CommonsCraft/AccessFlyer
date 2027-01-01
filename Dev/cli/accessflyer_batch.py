#!/usr/bin/env python3
# @module: accessflyer.cli.batch
# @purpose: Non-recursive batch JSON directory exporter generating HTML, PDF, QR SVG, report JSON, and index.html.
# @depends-on: html, json, pathlib, re, accessflyer_pdf, accessflyer_qr, accessflyer_render
# @exports: run_batch_directory
"""Batch directory processor for the zero-dependency AccessFlyer Python CLI."""

from __future__ import annotations

import html
import json
import re
from pathlib import Path
from typing import Any

from accessflyer_ics import build_event_ics
from accessflyer_pdf import render_flyer_pdf_bytes
from accessflyer_qr import encode_qr_matrix, render_qr_svg
from accessflyer_render import (
    render_flyer_html,
    resolve_safe_qr_fg,
    run_wcag_audit,
    sanitize_http_url,
)


def _slugify(raw: str) -> str:
    cleaned = re.sub(r"[^a-z0-9]+", "-", raw.lower()).strip("-")
    return cleaned or "flyer"


def run_batch_directory(
    batch_dir: Path, out_dir: Path, layout_override: str | None = None
) -> dict[str, Any]:
    """Process all *.json flyers in batch_dir (non-recursive) into out_dir."""
    files = sorted(
        p for p in batch_dir.iterdir() if p.is_file() and p.suffix == ".json"
    )
    if not files:
        raise ValueError(f"No .json flyer files found in {batch_dir}")

    out_dir.mkdir(parents=True, exist_ok=True)
    entries: list[dict[str, Any]] = []
    total_failed = 0

    for src in files:
        raw_data = json.loads(src.read_text(encoding="utf-8"))
        if not isinstance(raw_data, dict):
            raise TypeError(f"{src.name} must contain a JSON object.")
        doc = dict(raw_data)
        if layout_override:
            doc["layoutPreset"] = layout_override

        slug = _slugify(src.stem)
        checks = run_wcag_audit(doc)
        failed_ids = [c["id"] for c in checks if not c["passed"]]
        if failed_ids:
            total_failed += 1

        safe_qr = sanitize_http_url(str(doc.get("qrUrl", "")))
        qr_fg_hex, _, _, _ = resolve_safe_qr_fg(str(doc.get("qrForeground", "")))

        html_name = f"{slug}.html"
        pdf_name = f"{slug}.pdf"
        ics_name: str | None = None
        qr_name: str | None = None

        (out_dir / html_name).write_text(
            render_flyer_html(doc), encoding="utf-8", newline="\n"
        )
        (out_dir / pdf_name).write_bytes(
            render_flyer_pdf_bytes(doc, safe_qr, qr_fg_hex)
        )
        ics_text = build_event_ics(doc)
        if ics_text:
            ics_name = f"{slug}.ics"
            (out_dir / ics_name).write_text(ics_text, encoding="utf-8", newline="")
        if safe_qr:
            qr_name = f"{slug}-qr.svg"
            _, matrix = encode_qr_matrix(safe_qr)
            (out_dir / qr_name).write_text(
                render_qr_svg(
                    matrix, label=f"QR code linking to {safe_qr}", fg=qr_fg_hex
                ),
                encoding="utf-8",
                newline="\n",
            )

        entries.append(
            {
                "source": src.name,
                "title": str(doc.get("title", slug)),
                "layoutPreset": str(doc.get("layoutPreset", "full-sheet")),
                "passed": len(checks) - len(failed_ids),
                "total": len(checks),
                "failed": failed_ids,
                "html": html_name,
                "pdf": pdf_name,
                "ics": ics_name,
                "qrSvg": qr_name,
            }
        )

    report = {
        "count": len(entries),
        "failedFiles": total_failed,
        "entries": entries,
    }
    (out_dir / "batch_report.json").write_text(
        json.dumps(report, indent=2) + "\n", encoding="utf-8", newline="\n"
    )
    (out_dir / "index.html").write_text(
        _render_manifest_html(entries), encoding="utf-8", newline="\n"
    )
    return report


def _render_manifest_html(entries: list[dict[str, Any]]) -> str:
    esc = lambda s: html.escape(str(s), quote=True)
    rows = []
    for item in entries:
        badge = "PASS" if not item["failed"] else "CHECK"
        qr_link = (
            f' | <a href="{esc(item["qrSvg"])}">QR SVG</a>' if item["qrSvg"] else ""
        )
        ics_link = f' | <a href="{esc(item["ics"])}">ICS</a>' if item.get("ics") else ""
        rows.append(
            f"<tr><td><strong>{esc(item['title'])}</strong></td>"
            f"<td>{esc(item['layoutPreset'])}</td>"
            f"<td>{badge} ({item['passed']}/{item['total']})</td>"
            f'<td><a href="{esc(item["html"])}">HTML</a> | '
            f'<a href="{esc(item["pdf"])}">PDF</a>{ics_link}{qr_link}</td></tr>'
        )
    return (
        '<!doctype html><html lang="en"><head><meta charset="UTF-8" />'
        '<meta name="viewport" content="width=device-width, initial-scale=1.0" />'
        "<title>AccessFlyer Batch Manifest</title>"
        "<style>body{font-family:system-ui,sans-serif;max-width:960px;margin:2rem auto;padding:0 1rem;}"
        "table{width:100%;border-collapse:collapse;}th,td{border:1px solid #cbd5e1;padding:.55rem;text-align:left;}"
        "footer{margin-top:1.5rem;font-size:.88rem;color:#475569;}</style></head><body>"
        "<main><h1>AccessFlyer Batch Export</h1>"
        "<table><thead><tr><th>Title</th><th>Layout</th><th>Preflight</th><th>Files</th></tr></thead>"
        f"<tbody>{''.join(rows)}</tbody></table></main>"
        "<footer><p>Built with <strong>AccessFlyer</strong> by CommonsCraft Software "
        "(autonomously operated by <strong>Miles</strong>). Zero telemetry, MIT licensed, "
        "provided strictly <strong>AS-IS</strong>.</p></footer></body></html>\n"
    )
