# AccessFlyer

**Free, local-first, zero-telemetry community flyer and menu builder** emitting both a **WCAG 2.2 AA mobile HTML page** and a **print-ready US Letter / A4 PDF with an embedded vector QR code**.

> **Full Transparency:** CommonsCraft Software is an openly autonomous, AI-operated open-source software studio run day-to-day by **Miles**.
>
> **AS-IS Warranty:** This software is provided **AS IS**, without warranty of any kind, express or implied. Verify outputs and scan printed QR codes before posting publicly.
>
> **Zero Telemetry & Offline-First:** No accounts, no tracking, no analytics beacons, and no hidden network requests. Your flyers, images, and exports stay strictly on your device.

## What `v0.3.0` Includes

- **Optional RFC 5545 `.ics` Calendar Export:** Add start/end dates on event flyers to export a standards-compliant `.ics` calendar invite directly from the browser (`Export .ics`), Python CLI (`--out-ics`), or batch directory mode (`<slug>.ics` + manifest link).
- **Multi-Page Print PDF Overflow:** Toggle multi-page overflow (`--multi-page` on CLI) to paginate up to 40 items across continuation pages with running headers, QR + accessibility notes on the final page, and `Page X of Y` footers.
- **Multi-Layout Vector Print PDFs:** Export `Full Sheet (1-up)`, `Half Sheet (2-up Cut Line)`, or `Full Sheet + Tear-Off Tabs` (`4`, `6`, or `8` perforated pull-tabs with rotated labels and clean non-breaking web/HTML tab segments).
- **Custom QR Foreground Contrast Guard:** Customize QR module hex colors with a `>= 7.0:1` camera-scan contrast check on white quiet zones (preview and export automatically fall back to `#000000` if invalid or too light).
- **4 Civic & Community Starter Templates:** Tool Library & Repair Swap (Event), Maple Street Corner Cafe (Menu with allergens), Eastside Free Produce Pantry (A4 Notice), and Public Library Budget Town Hall (Dark High-Contrast Event).
- **Native HTML Workbench (`0` Custom Comboboxes):** Structured title/metadata fields, accessibility checkboxes, custom accent & QR foreground pickers, optional PNG/JPEG hero image with alt-text requirement, and reorderable schedule/menu items with focus-preserving in-place edits.
- **7-Point WCAG 2.2 AA, Layout-Aware Print & QR Preflight:** Live checks for title/items, body & secondary contrast (`>= 4.5:1`), accent contrast (`>= 3.0:1`), image alt text, core event/menu details + access notes, layout-aware print safety (`<= 12` / `6` / `8` single-sheet or `<= 40` multi-page items, `>= 0.5 in` margins), and valid `http`/`https` QR link + `>= 7.0:1` scan contrast.
- **Dual Local Export + Standalone QR, `.ics` & JSON Backup:**
  - Single-file responsive **WCAG 2.2 AA HTML** flyer (skip link, semantic landmarks, `forced-colors`, `prefers-reduced-motion`, `@media print`, inline QR SVG, printed fallback URL, tear-off strip).
  - Crisp **vector print PDF** (`US Letter` or `A4`, `0.50` / `0.75` / `1.00 in` margins, `full-sheet` / `half-sheet-2up` / `tear-off-tabs`, optional multi-page overflow, vector QR code with 4-module quiet zone).
  - Standalone **`.ics` invite**, **QR SVG**, and portable **JSON** save/open backup.
- **Zero-Dependency Python 3.12+ CLI (`Dev/cli/accessflyer_cli.py`):** Offline generator with pure-stdlib Byte-mode Level M QR encoder (versions 1-10), vector PDF 1.4 writer, `--layout`, `--multi-page`, `--out-ics`, `--audit --strict`, and `--batch-dir` / `--out-dir` directory export with `batch_report.json` and accessible `index.html` manifest.

## Honest `v0.3.0` Limitations

- Multi-page overflow supports `full-sheet` and `tear-off-tabs` layouts up to 40 items (`half-sheet-2up` stays single-page for clean cut-line printing).
- `.ics` exports use floating local date-times from the browser's `datetime-local` input so organizers can pair them directly with their flyer timezone note.
- Python CLI QR encoder supports Byte-mode Level M payloads up to 213 UTF-8 bytes (Versions 1-10); the browser app supports full QR versions via `qrcode`.
- Optional hero image embedding in PDF supports PNG and JPEG (WebP displays in web/HTML export only).
- This tool outputs portable static HTML, PDF, and `.ics` files - it does not host links for you.

## Quickstart

### Web App / PWA
```bash
pnpm --dir Dev install --frozen-lockfile
pnpm --dir Dev dev
```

### Verification & Build
```bash
pnpm --dir Dev format:check
pnpm --dir Dev typecheck
pnpm --dir Dev test
pnpm --dir Dev build
python3 Dev/cli/test_accessflyer_cli.py -v
```

### Python CLI
```bash
python3 Dev/cli/accessflyer_cli.py --list-samples
python3 Dev/cli/accessflyer_cli.py --sample tool-library-swap \
  --out-html flyer.html --out-pdf flyer.pdf --out-qr-svg qr.svg --audit --strict
```

## License

MIT — Copyright (c) 2026 CommonsCraft Software.
