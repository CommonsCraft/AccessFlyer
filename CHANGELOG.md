# Changelog

All notable changes to **AccessFlyer** are documented in this file.

## [0.1.0] — 2026-12-28
### Added
- Initial vertical slice for local-first accessible community flyers, menus, and notices (`MIT`, zero telemetry, AS-IS).
- Four WCAG-verified starter templates (`tool-library-swap`, `corner-cafe-menu`, `free-produce-pantry`, `library-town-hall`) and three themes (`warm-paper`, `ink-night`, `print-crisp`).
- Seven-point WCAG 2.2 AA, one-sheet print-safety, and QR-readiness preflight.
- Dual local export to self-contained WCAG 2.2 AA mobile HTML and vector `pdf-lib` US Letter / A4 print PDF with embedded vector QR code and 4-module quiet zone.
- Standalone QR SVG export, JSON backup save/open, `localStorage` autosave, and offline PWA shell (`sw.js`).
- Zero-dependency Python 3.12+ CLI (`Dev/cli/accessflyer_cli.py`) with pure-stdlib Byte-mode Level M QR encoder (versions 1–10) and vector PDF 1.4 writer.
- CI and GitHub Pages workflows, unit tests, visible Chrome Stage 2 E2E script, and hard-cut demo reel recorder.
