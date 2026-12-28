# AccessFlyer — Architecture

- `Dev/src/core/`: Types, WCAG contrast math & themes, sanitizer (XSS + WinAnsi), starter templates, `localStorage`/JSON storage, and SW registration.
- `Dev/src/features/qr/`: `qrcode` Byte-mode Level M matrix + accessible SVG renderer.
- `Dev/src/features/audit/`: 7-point WCAG 2.2 AA, print-safety, and QR-readiness preflight.
- `Dev/src/features/export/`: Self-contained HTML exporter and `pdf-lib` vector PDF exporter.
- `Dev/src/features/preview/` & `ui/`: Live preview sheet, persistent debounced `aria-live` announcer, focus-preserving block editor, and download actions.
- `Dev/cli/`: Pure-stdlib Python 3.12+ companion CLI (`accessflyer_qr.py`, `accessflyer_pdf.py`, `accessflyer_render.py`, `accessflyer_cli.py`).
