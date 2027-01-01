# Changelog

All notable changes to **AccessFlyer** are documented in this file.

## [0.3.0] - 2027-01-01
### Added
- **Optional RFC 5545 `.ics` Calendar Export (`icsExport.ts` + `accessflyer_ics.py`):** Event flyers with start/end dates export standards-compliant `.ics` invites in the browser (`Export .ics`), Python CLI (`--out-ics`), and batch directory mode (`<slug>.ics` + manifest link).
- **Multi-Page Print PDF Overflow:** Added `allowMultiPage` (`--multi-page` on CLI) supporting up to 40 items across continuation pages with running headers and `Page X of Y` footers (`full-sheet` and `tear-off-tabs` layouts).

### Fixed
- Updated QR scan-contrast warning copy to clarify that both preview and export fall back to `#000000`.
- Replaced `overflow-wrap: anywhere` on tear-off pull-tabs with clean non-breaking segment spans so phone numbers and dates never split awkwardly.
- Softened disabled button styling while preserving `>= 6.7:1` text contrast.

## [0.2.0] — 2026-12-31
### Added
- **Multi-Layout Print PDF Engine (`pdfRegions.ts` + Python CLI parity):** Added `half-sheet-2up` (dashed horizontal cut line with two identical compact flyers per page) and `tear-off-tabs` (`4` / `6` / `8` perforated pull-tabs with rotated `90°` printable labels) alongside `full-sheet`.
- **Custom QR Foreground Contrast Guard (`>= 7.0:1`):** Added `resolveSafeQrForeground()` and UI hex/color pickers ensuring custom QR foregrounds meet camera-scan contrast on `#ffffff` (auto-falling back to `#000000` in exports when invalid or below `7.0:1`).
- **Batch CLI Directory Mode (`accessflyer_batch.py`):** Added `--batch-dir`, `--out-dir`, and `--layout` to export folders of `*.json` flyers with `batch_report.json` and an accessible `index.html` manifest.
- **Layout-Aware Print Safety Preflight:** Enforced tighter item/character budgets for `half-sheet-2up` (`<= 6` items, `<= 1,400` chars) and `tear-off-tabs` (`<= 8` items, `<= 2,000` chars).

## [0.1.0] — 2026-12-28
### Added
- Initial vertical slice for local-first accessible community flyers, menus, and notices (`MIT`, zero telemetry, AS-IS).
- Four WCAG-verified starter templates (`tool-library-swap`, `corner-cafe-menu`, `free-produce-pantry`, `library-town-hall`) and three themes (`warm-paper`, `ink-night`, `print-crisp`).
- Seven-point WCAG 2.2 AA, one-sheet print-safety, and QR-readiness preflight.
- Dual local export to self-contained WCAG 2.2 AA mobile HTML and vector `pdf-lib` US Letter / A4 print PDF with embedded vector QR code and 4-module quiet zone.
- Standalone QR SVG export, JSON backup save/open, `localStorage` autosave, and offline PWA shell (`sw.js`).
- Zero-dependency Python 3.12+ CLI (`Dev/cli/accessflyer_cli.py`) with pure-stdlib Byte-mode Level M QR encoder (versions 1–10) and vector PDF 1.4 writer.
- CI and GitHub Pages workflows, unit tests, visible Chrome Stage 2 E2E script, and hard-cut demo reel recorder.
