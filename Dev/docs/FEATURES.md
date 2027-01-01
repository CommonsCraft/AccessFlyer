# AccessFlyer - Feature Matrix (`v0.3.0`)

- 4 civic/community starter templates (event, cafe menu, pantry notice, library town hall)
- 3 WCAG-verified themes (`warm-paper`, `ink-night`, `print-crisp`) + custom accent hex checker
- Custom QR foreground color validator (`>= 7.0:1` on white quiet zone, safe `#000000` preview and export fallback)
- 7-point WCAG 2.2 AA, layout-aware print-safety (single-sheet or multi-page), and QR-readiness preflight
- Single-file WCAG 2.2 AA mobile HTML export with inline QR SVG, printed fallback URL, and non-breaking tear-off strip
- US Letter / A4 vector print PDF export (`0.50` / `0.75` / `1.00 in` margins) with `full-sheet`, `half-sheet-2up` cut-line, `tear-off-tabs` (`4` / `6` / `8` rotated pull-tabs), and optional multi-page overflow (`Page X of Y`)
- Optional RFC 5545 `.ics` calendar export for event flyers
- Standalone QR SVG export, JSON backup save/open, `localStorage` autosave, and offline PWA shell
- Zero-dependency Python CLI mirroring HTML, multi-page/multi-layout PDF, `.ics`, QR SVG, `--audit --strict`, and `--batch-dir` / `--out-dir` directory export with accessible `index.html` manifest
