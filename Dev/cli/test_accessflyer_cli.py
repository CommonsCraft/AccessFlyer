#!/usr/bin/env python3
# @module: accessflyer.cli.tests
# @purpose: Ephemeral offline unittest suite for AccessFlyer Python CLI, QR encoder, and PDF export.
# @depends-on: json, pathlib, subprocess, sys, tempfile, unittest
# @exports: TestAccessFlyerCli
"""Unit tests for the zero-dependency AccessFlyer Python CLI."""

from __future__ import annotations

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

CLI_DIR = Path(__file__).resolve().parent
if str(CLI_DIR) not in sys.path:
    sys.path.insert(0, str(CLI_DIR))

from accessflyer_qr import encode_qr_matrix, render_qr_svg
from accessflyer_render import (
    SAMPLES,
    contrast_ratio,
    render_flyer_html,
    run_wcag_audit,
    sanitize_http_url,
)

CLI_PATH = CLI_DIR / "accessflyer_cli.py"


class TestAccessFlyerCli(unittest.TestCase):
    """Verify samples, sanitization, QR generation, HTML/PDF exports, and strict audit exit codes."""

    def test_all_samples_pass_preflight(self) -> None:
        self.assertEqual(len(SAMPLES), 4)
        for sample_id, doc in SAMPLES.items():
            checks = run_wcag_audit(doc)
            self.assertEqual(len(checks), 7, sample_id)
            self.assertTrue(
                all(c["passed"] for c in checks), f"{sample_id} failed: {checks}"
            )

    def test_contrast_and_sanitizer(self) -> None:
        self.assertAlmostEqual(contrast_ratio("#000000", "#ffffff"), 21.0, places=2)
        self.assertIsNone(sanitize_http_url("javascript:alert(1)"))
        self.assertIsNone(sanitize_http_url("https://user:pass@example.org"))
        self.assertEqual(
            sanitize_http_url("https://example.org/flyer"), "https://example.org/flyer"
        )

    def test_xss_escaped_in_html(self) -> None:
        evil = dict(SAMPLES["tool-library-swap"])
        evil["title"] = '<script>alert("x")</script>'
        evil["qrUrl"] = "javascript:alert(1)"
        out = render_flyer_html(evil)
        self.assertNotIn("<script>", out)
        self.assertIn("&lt;script&gt;", out)
        self.assertNotIn("javascript:", out)
        self.assertIn("autonomously operated by <strong>Miles</strong>", out)

    def test_qr_encoder_versions_and_svg(self) -> None:
        ver, mat = encode_qr_matrix("https://oakwoodtools.example.org/jan-repair-swap")
        self.assertGreaterEqual(ver, 1)
        self.assertEqual(len(mat), 17 + ver * 4)
        svg = render_qr_svg(mat, label="Test QR")
        self.assertIn('role="img"', svg)
        self.assertIn("<rect", svg)

    def test_cli_export_and_strict_audit(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            html_out = tmp_dir / "flyer.html"
            pdf_out = tmp_dir / "flyer.pdf"
            qr_out = tmp_dir / "qr.svg"
            res = subprocess.run(
                [
                    sys.executable,
                    str(CLI_PATH),
                    "--sample",
                    "free-produce-pantry",
                    "--out-html",
                    str(html_out),
                    "--out-pdf",
                    str(pdf_out),
                    "--out-qr-svg",
                    str(qr_out),
                    "--audit",
                    "--strict",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(res.returncode, 0, res.stderr)
            report = json.loads(res.stdout)
            self.assertEqual(report["passed"], 7)
            self.assertTrue(
                html_out.read_text(encoding="utf-8").startswith("<!doctype html>")
            )
            pdf_bytes = pdf_out.read_bytes()
            self.assertTrue(pdf_bytes.startswith(b"%PDF-1.4"))
            self.assertIn(b"MediaBox [0 0 595.28 841.89]", pdf_bytes)
            self.assertIn("%%EOF".encode("ascii"), pdf_bytes)
            self.assertIn("<svg", qr_out.read_text(encoding="utf-8"))

    def test_strict_audit_fails_on_bad_contrast(self) -> None:
        bad = dict(SAMPLES["tool-library-swap"])
        bad["customAccent"] = "#efefef"
        bad["qrUrl"] = "ftp://invalid.example.org"
        with tempfile.TemporaryDirectory() as tmp:
            inp = Path(tmp) / "bad.json"
            inp.write_text(json.dumps(bad), encoding="utf-8")
            res = subprocess.run(
                [
                    sys.executable,
                    str(CLI_PATH),
                    "--input",
                    str(inp),
                    "--audit",
                    "--strict",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(res.returncode, 1)
            report = json.loads(res.stdout)
            self.assertIn("ui-contrast", report["failed"])
            self.assertIn("qr-readiness", report["failed"])

    def test_layouts_qr_guard_and_batch_dir(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            half_pdf = tmp_dir / "half.pdf"
            tear_pdf = tmp_dir / "tear.pdf"
            tear_html = tmp_dir / "tear.html"

            r1 = subprocess.run(
                [
                    sys.executable,
                    str(CLI_PATH),
                    "--sample",
                    "tool-library-swap",
                    "--layout",
                    "half-sheet-2up",
                    "--out-pdf",
                    str(half_pdf),
                    "--strict",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(r1.returncode, 0, r1.stderr)
            self.assertIn(b"CUT HERE - HALF-SHEET", half_pdf.read_bytes())

            r2 = subprocess.run(
                [
                    sys.executable,
                    str(CLI_PATH),
                    "--sample",
                    "corner-cafe-menu",
                    "--layout",
                    "tear-off-tabs",
                    "--out-pdf",
                    str(tear_pdf),
                    "--out-html",
                    str(tear_html),
                    "--strict",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(r2.returncode, 0, r2.stderr)
            self.assertIn(b"TEAR OFF BELOW", tear_pdf.read_bytes())
            self.assertIn("af-tearoff-tab", tear_html.read_text(encoding="utf-8"))

            low_qr = dict(SAMPLES["tool-library-swap"])
            low_qr["qrForeground"] = "#aaaaaa"
            bad_file = tmp_dir / "low_qr.json"
            bad_file.write_text(json.dumps(low_qr), encoding="utf-8")
            r3 = subprocess.run(
                [
                    sys.executable,
                    str(CLI_PATH),
                    "--input",
                    str(bad_file),
                    "--audit",
                    "--strict",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(r3.returncode, 1)
            self.assertIn("qr-readiness", json.loads(r3.stdout)["failed"])

            batch_in = tmp_dir / "in"
            batch_out = tmp_dir / "out"
            batch_in.mkdir()
            (batch_in / "event.json").write_text(
                json.dumps(SAMPLES["tool-library-swap"]), encoding="utf-8"
            )
            (batch_in / "pantry.json").write_text(
                json.dumps(SAMPLES["free-produce-pantry"]), encoding="utf-8"
            )
            r4 = subprocess.run(
                [
                    sys.executable,
                    str(CLI_PATH),
                    "--batch-dir",
                    str(batch_in),
                    "--out-dir",
                    str(batch_out),
                    "--strict",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(r4.returncode, 0, r4.stderr)
            report = json.loads(
                (batch_out / "batch_report.json").read_text(encoding="utf-8")
            )
            self.assertEqual(report["count"], 2)
            self.assertEqual(report["failedFiles"], 0)
            self.assertTrue((batch_out / "event.pdf").exists())
            self.assertTrue((batch_out / "pantry.html").exists())
            self.assertIn(
                "AccessFlyer Batch Export",
                (batch_out / "index.html").read_text(encoding="utf-8"),
            )
            self.assertTrue((batch_out / "event.ics").exists())
            self.assertIn("ICS", (batch_out / "index.html").read_text(encoding="utf-8"))

    def test_ics_export_and_multipage_pdf(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            ics_out = tmp_dir / "swap.ics"
            r_ics = subprocess.run(
                [
                    sys.executable,
                    str(CLI_PATH),
                    "--sample",
                    "tool-library-swap",
                    "--out-ics",
                    str(ics_out),
                    "--strict",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(r_ics.returncode, 0, r_ics.stderr)
            ics_raw = ics_out.read_text(encoding="utf-8")
            self.assertIn("BEGIN:VCALENDAR", ics_raw)
            self.assertIn("DTSTART:20270116T100000", ics_raw)
            self.assertIn("END:VCALENDAR", ics_raw)

            r_bad_ics = subprocess.run(
                [
                    sys.executable,
                    str(CLI_PATH),
                    "--sample",
                    "corner-cafe-menu",
                    "--out-ics",
                    str(tmp_dir / "menu.ics"),
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(r_bad_ics.returncode, 2)

            mp_doc = dict(SAMPLES["tool-library-swap"])
            mp_doc["allowMultiPage"] = True
            mp_doc["items"] = [
                {
                    "id": f"m-{i}",
                    "heading": f"Station {i}: Neighborhood Resource Desk",
                    "meta": f"Table {i}",
                    "body": "Step-free workshop station with large-print handouts and seating.",
                    "tags": ["Free", "Accessible"],
                }
                for i in range(1, 19)
            ]
            mp_json = tmp_dir / "mp.json"
            mp_pdf = tmp_dir / "mp.pdf"
            mp_json.write_text(json.dumps(mp_doc), encoding="utf-8")
            r_mp = subprocess.run(
                [
                    sys.executable,
                    str(CLI_PATH),
                    "--input",
                    str(mp_json),
                    "--multi-page",
                    "--out-pdf",
                    str(mp_pdf),
                    "--strict",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(r_mp.returncode, 0, r_mp.stderr)
            pdf_bytes = mp_pdf.read_bytes()
            self.assertIn(b"/Count 2", pdf_bytes)
            self.assertIn(b"Page 1 of 2", pdf_bytes)
            self.assertIn(b"Page 2 of 2", pdf_bytes)


if __name__ == "__main__":
    unittest.main()
