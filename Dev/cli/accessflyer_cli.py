#!/usr/bin/env python3
# @module: accessflyer.cli.main
# @purpose: Zero-dependency CLI exporting WCAG HTML flyers, QR print PDFs, and QR SVGs.
# @depends-on: argparse, json, pathlib, sys, accessflyer_pdf, accessflyer_qr, accessflyer_render
# @exports: main
"""AccessFlyer zero-dependency command-line tool (MIT, CommonsCraft Software)."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

from accessflyer_pdf import render_flyer_pdf_bytes
from accessflyer_qr import encode_qr_matrix, render_qr_svg
from accessflyer_render import (
    SAMPLES,
    render_flyer_html,
    run_wcag_audit,
    sanitize_http_url,
)

VERSION = "0.1.0"


def _load_doc(args: argparse.Namespace) -> dict[str, Any]:
    if args.input:
        data = json.loads(Path(args.input).read_text(encoding="utf-8"))
        if not isinstance(data, dict):
            raise ValueError("Input JSON must be an object.")
        return data
    if args.sample:
        if args.sample not in SAMPLES:
            raise ValueError(
                f"Unknown sample '{args.sample}'. Available: {', '.join(sorted(SAMPLES))}"
            )
        return dict(SAMPLES[args.sample])
    raise ValueError("Provide either --input <file.json> or --sample <id>.")


def main(argv: list[str] | None = None) -> int:
    """Execute AccessFlyer CLI export and preflight commands."""
    parser = argparse.ArgumentParser(
        description="AccessFlyer CLI — WCAG HTML + QR Print PDF generator (MIT, AS-IS)."
    )
    parser.add_argument(
        "--version", action="store_true", help="Print CLI version and exit."
    )
    parser.add_argument(
        "--list-samples",
        action="store_true",
        help="List built-in starter template IDs.",
    )
    parser.add_argument("--input", type=str, help="Path to AccessFlyer JSON document.")
    parser.add_argument("--sample", type=str, help="Built-in sample template ID.")
    parser.add_argument(
        "--out-html", type=str, help="Write standalone WCAG 2.2 AA mobile HTML flyer."
    )
    parser.add_argument(
        "--out-pdf", type=str, help="Write vector print PDF flyer with QR code."
    )
    parser.add_argument(
        "--out-qr-svg",
        type=str,
        help="Write standalone QR SVG with 4-module quiet zone.",
    )
    parser.add_argument(
        "--audit",
        action="store_true",
        help="Print 7-point WCAG & print preflight JSON report.",
    )
    parser.add_argument(
        "--strict",
        action="store_true",
        help="Exit non-zero if any preflight check fails.",
    )
    args = parser.parse_args(argv)

    if args.version:
        print(f"accessflyer-cli {VERSION}")
        return 0
    if args.list_samples:
        print("\n".join(sorted(SAMPLES)))
        return 0

    try:
        doc = _load_doc(args)
    except (OSError, ValueError, json.JSONDecodeError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2

    checks = run_wcag_audit(doc)
    failed = [c["id"] for c in checks if not c["passed"]]
    safe_qr = sanitize_http_url(str(doc.get("qrUrl", "")))

    if args.audit:
        print(
            json.dumps(
                {
                    "passed": len(checks) - len(failed),
                    "total": len(checks),
                    "failed": failed,
                    "checks": checks,
                },
                indent=2,
            )
        )

    if args.out_html:
        out_path = Path(args.out_html)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(render_flyer_html(doc), encoding="utf-8", newline="\n")

    if args.out_pdf:
        out_path = Path(args.out_pdf)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_bytes(render_flyer_pdf_bytes(doc, safe_qr))

    if args.out_qr_svg:
        if not safe_qr:
            print(
                "error: cannot export QR SVG without a valid http/https qrUrl.",
                file=sys.stderr,
            )
            return 2
        _, matrix = encode_qr_matrix(safe_qr)
        out_path = Path(args.out_qr_svg)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(
            render_qr_svg(matrix, label=f"QR code linking to {safe_qr}"),
            encoding="utf-8",
            newline="\n",
        )

    if args.strict and failed:
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
