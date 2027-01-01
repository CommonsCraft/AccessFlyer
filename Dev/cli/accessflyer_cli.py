#!/usr/bin/env python3
# @module: accessflyer.cli.main
# @purpose: Zero-dependency CLI exporting WCAG HTML flyers, multi-layout QR print PDFs, QR SVGs, and batch directories.
# @depends-on: argparse, json, pathlib, sys, accessflyer_batch, accessflyer_pdf, accessflyer_qr, accessflyer_render
# @exports: main
"""AccessFlyer zero-dependency command-line tool (MIT, CommonsCraft Software)."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

from accessflyer_batch import run_batch_directory
from accessflyer_ics import build_event_ics
from accessflyer_pdf import render_flyer_pdf_bytes
from accessflyer_qr import encode_qr_matrix, render_qr_svg
from accessflyer_render import (
    SAMPLES,
    render_flyer_html,
    resolve_safe_qr_fg,
    run_wcag_audit,
    sanitize_http_url,
)

VERSION = "0.3.0"
LAYOUT_CHOICES = ("full-sheet", "half-sheet-2up", "tear-off-tabs")


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="AccessFlyer CLI - WCAG HTML + multi-layout QR Print PDF generator (MIT, AS-IS)."
    )
    parser.add_argument("--version", action="store_true", help="Print CLI version.")
    parser.add_argument("--list-samples", action="store_true", help="List sample IDs.")
    parser.add_argument("--input", type=str, help="Path to AccessFlyer JSON document.")
    parser.add_argument("--sample", type=str, help="Built-in sample template ID.")
    parser.add_argument("--batch-dir", type=str, help="Directory of *.json flyers.")
    parser.add_argument("--out-dir", type=str, help="Destination dir for --batch-dir.")
    parser.add_argument("--layout", choices=LAYOUT_CHOICES, help="Override layout.")
    parser.add_argument(
        "--multi-page", action="store_true", help="Enable multi-page PDF overflow."
    )
    parser.add_argument("--out-html", type=str, help="Write standalone HTML flyer.")
    parser.add_argument("--out-pdf", type=str, help="Write vector print PDF flyer.")
    parser.add_argument(
        "--out-ics", type=str, help="Write RFC 5545 .ics calendar invite."
    )
    parser.add_argument("--out-qr-svg", type=str, help="Write standalone QR SVG.")
    parser.add_argument("--audit", action="store_true", help="Print audit JSON.")
    parser.add_argument("--strict", action="store_true", help="Exit 1 on audit fail.")
    return parser


def _load_doc(args: argparse.Namespace) -> dict[str, Any]:
    if args.input:
        data = json.loads(Path(args.input).read_text(encoding="utf-8"))
        if not isinstance(data, dict):
            raise TypeError("Input JSON must be an object.")
        return data
    if args.sample:
        if args.sample not in SAMPLES:
            raise ValueError(
                f"Unknown sample '{args.sample}'. Available: {', '.join(sorted(SAMPLES))}"
            )
        return dict(SAMPLES[args.sample])
    raise ValueError(
        "Provide --input <file.json>, --sample <id>, or --batch-dir <dir>."
    )


def _export_single(args: argparse.Namespace, doc: dict[str, Any]) -> int:
    checks = run_wcag_audit(doc)
    failed = [c["id"] for c in checks if not c["passed"]]
    safe_qr = sanitize_http_url(str(doc.get("qrUrl", "")))
    qr_fg_hex, _, _, _ = resolve_safe_qr_fg(str(doc.get("qrForeground", "")))

    if args.audit:
        report = {
            "passed": len(checks) - len(failed),
            "total": len(checks),
            "failed": failed,
            "checks": checks,
        }
        print(json.dumps(report, indent=2))

    if args.out_html:
        out_path = Path(args.out_html)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(render_flyer_html(doc), encoding="utf-8", newline="\n")

    if args.out_pdf:
        out_path = Path(args.out_pdf)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_bytes(render_flyer_pdf_bytes(doc, safe_qr, qr_fg_hex))

    if args.out_ics:
        ics = build_event_ics(doc)
        if not ics:
            print(
                "error: missing valid eventStartIso / eventEndIso for .ics export.",
                file=sys.stderr,
            )
            return 2
        out_path = Path(args.out_ics)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(ics, encoding="utf-8", newline="")

    if args.out_qr_svg:
        if not safe_qr:
            print("error: missing valid http/https qrUrl.", file=sys.stderr)
            return 2
        _, matrix = encode_qr_matrix(safe_qr)
        out_path = Path(args.out_qr_svg)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(
            render_qr_svg(matrix, label=f"QR code linking to {safe_qr}", fg=qr_fg_hex),
            encoding="utf-8",
            newline="\n",
        )

    return 1 if (args.strict and failed) else 0


def main(argv: list[str] | None = None) -> int:
    """Execute AccessFlyer CLI export, batch processing, and preflight commands."""
    args = _build_parser().parse_args(argv)
    if args.version:
        print(f"accessflyer-cli {VERSION}")
        return 0
    if args.list_samples:
        print("\n".join(sorted(SAMPLES)))
        return 0

    if args.batch_dir:
        if not args.out_dir:
            print("error: --batch-dir requires --out-dir.", file=sys.stderr)
            return 2
        try:
            report = run_batch_directory(
                Path(args.batch_dir), Path(args.out_dir), args.layout
            )
        except (OSError, TypeError, ValueError, json.JSONDecodeError) as exc:
            print(f"error: {exc}", file=sys.stderr)
            return 2
        print(json.dumps(report, indent=2))
        return 1 if (args.strict and report["failedFiles"] > 0) else 0

    try:
        doc = _load_doc(args)
    except (OSError, TypeError, ValueError, json.JSONDecodeError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    if args.layout:
        doc["layoutPreset"] = args.layout
    if args.multi_page:
        doc["allowMultiPage"] = True
    return _export_single(args, doc)


if __name__ == "__main__":
    raise SystemExit(main())
