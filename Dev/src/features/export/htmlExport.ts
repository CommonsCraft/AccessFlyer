// @module: accessflyer.features.export.htmlExport
// @purpose: Builds a self-contained single-file WCAG 2.2 AA mobile HTML flyer with inline QR and print CSS.
// @depends-on: core/palette, core/sanitizer, core/types, features/qr/qrEncoder
// @exports: buildAccessibleHtmlFlyer

import { contrastRatio, resolveSafeQrForeground, resolveThemeColors } from "../../core/palette";
import { escapeHtml, sanitizeHttpUrl, sanitizeImageDataUrl } from "../../core/sanitizer";
import {
  ACCESSIBILITY_LABELS,
  MARGIN_INCHES,
  PAPER_POINTS,
  type FlyerDocument
} from "../../core/types";
import { buildQrMatrix, renderQrSvg } from "../qr/qrEncoder";

function renderTags(tags: string[]): string {
  if (tags.length === 0) {
    return "";
  }
  const pills = tags.map((tag) => `<li class="af-tag">${escapeHtml(tag)}</li>`).join("");
  return `<ul class="af-tags" aria-label="Tags">${pills}</ul>`;
}

function renderItems(doc: FlyerDocument): string {
  const valid = doc.items.filter(
    (item) => item.heading.trim().length > 0 || item.body.trim().length > 0
  );
  if (valid.length === 0) {
    return `<p class="af-muted">No flyer items listed yet.</p>`;
  }
  return valid
    .map((item) => {
      const meta = item.meta.trim()
        ? `<span class="af-item-meta">${escapeHtml(item.meta)}</span>`
        : "";
      const body = item.body.trim() ? `<p class="af-item-body">${escapeHtml(item.body)}</p>` : "";
      return [
        `<article class="af-item">`,
        `<div class="af-item-head"><h3>${escapeHtml(item.heading || "Untitled item")}</h3>${meta}</div>`,
        body,
        renderTags(item.tags),
        `</article>`
      ].join("");
    })
    .join("\n");
}

function renderAccessSection(doc: FlyerDocument): string {
  const labels = doc.accessOptions.map((key) => ACCESSIBILITY_LABELS[key]);
  if (labels.length === 0 && !doc.accessNoteCustom.trim()) {
    return "";
  }
  const listItems = labels.map((label) => `<li>${escapeHtml(label)}</li>`).join("");
  const listHtml = listItems ? `<ul class="af-access-list">${listItems}</ul>` : "";
  const customHtml = doc.accessNoteCustom.trim()
    ? `<p class="af-access-custom">${escapeHtml(doc.accessNoteCustom)}</p>`
    : "";
  return [
    `<section class="af-access" aria-labelledby="access-heading">`,
    `<h2 id="access-heading">Accessibility &amp; Visitor Notes</h2>`,
    listHtml,
    customHtml,
    `</section>`
  ].join("");
}

function renderQrBlock(doc: FlyerDocument, fg: string, bg: string): string {
  const safeUrl = sanitizeHttpUrl(doc.qrUrl);
  if (!safeUrl) {
    return "";
  }
  const matrix = buildQrMatrix(safeUrl);
  if (!matrix) {
    return "";
  }
  const svg = renderQrSvg(matrix, {
    fg,
    bg,
    quietZoneModules: 4,
    label: `QR code linking to ${safeUrl}`,
    pixelSize: 120
  });
  const label = doc.qrLabel.trim() || "Scan for mobile-readable version";
  return [
    `<section class="af-qr-box" aria-labelledby="qr-heading">`,
    svg,
    `<div class="af-qr-copy">`,
    `<h2 id="qr-heading">${escapeHtml(label)}</h2>`,
    `<p class="af-qr-url"><a href="${escapeHtml(safeUrl)}">${escapeHtml(safeUrl)}</a></p>`,
    `</div>`,
    `</section>`
  ].join("");
}

export function buildAccessibleHtmlFlyer(doc: FlyerDocument): string {
  const theme = resolveThemeColors(doc.themeId, doc.customAccent);
  const qrFgHex = resolveSafeQrForeground(doc.qrForeground).hex;
  const accentText = contrastRatio(theme.accent, theme.surfaceBg) >= 4.5 ? theme.accent : theme.ink;
  const paper = PAPER_POINTS[doc.paperSize];
  const marginIn = MARGIN_INCHES[doc.marginPreset];
  const safeImg = sanitizeImageDataUrl(doc.heroImageDataUrl);
  const tabCount = Math.max(4, Math.min(8, Math.round(doc.tearOffCount || 6)));
  const tabLabel =
    doc.tearOffText.trim() || `${doc.title.trim() || "Flyer"} | ${doc.footerContact.trim() || ""}`;
  const tabSegments = tabLabel
    .split(/\s*[·|]\s*/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((seg) => `<span class="tab-seg">${escapeHtml(seg)}</span>`)
    .join("");
  const tearOffHtml =
    doc.layoutPreset === "tear-off-tabs"
      ? `<section class="af-tearoffs" aria-label="Printable tear-off tabs" style="grid-template-columns:repeat(${tabCount},minmax(0,1fr))">${Array.from(
          { length: tabCount },
          () => `<div class="af-tearoff-tab">${tabSegments}</div>`
        ).join("")}</section>`
      : "";
  const org = doc.organization.trim()
    ? `<p class="af-eyebrow">${escapeHtml(doc.organization)}</p>`
    : "";
  const subtitle = doc.subtitle.trim()
    ? `<p class="af-subtitle">${escapeHtml(doc.subtitle)}</p>`
    : "";
  const hero = safeImg
    ? `<figure class="af-hero"><img src="${escapeHtml(safeImg)}" alt="${escapeHtml(doc.heroImageAlt.trim() || doc.title)}" /></figure>`
    : "";

  const metaRows = [
    doc.dateLabel.trim() ? `<dt>When</dt><dd>${escapeHtml(doc.dateLabel)}</dd>` : "",
    doc.location.trim() ? `<dt>Where</dt><dd>${escapeHtml(doc.location)}</dd>` : "",
    doc.costLabel.trim() ? `<dt>Cost</dt><dd>${escapeHtml(doc.costLabel)}</dd>` : ""
  ]
    .filter(Boolean)
    .join("");

  const metaHtml = metaRows ? `<dl class="af-meta" aria-label="Key details">${metaRows}</dl>` : "";
  const contact = doc.footerContact.trim()
    ? `<p class="af-contact">${escapeHtml(doc.footerContact)}</p>`
    : "";
  const headingText = doc.mode === "menu" ? "Menu Items" : "Schedule & Details";

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(doc.title || "Accessible Flyer")}</title>
    <style>
      :root {
        --bg: ${theme.pageBg};
        --card: ${theme.surfaceBg};
        --ink: ${theme.ink};
        --muted: ${theme.muted};
        --accent: ${theme.accent};
        --accent-text: ${accentText};
        --accent-ink: ${theme.accentInk};
        --border: ${theme.border};
        --badge-bg: ${theme.badgeBg};
        --badge-ink: ${theme.badgeInk};
      }

      * { box-sizing: border-box; }
      body { margin: 0; font-family: "Atkinson Hyperlegible", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; line-height: 1.55; background: var(--bg); color: var(--ink); padding: 1rem; }

      .af-skip { position: absolute; left: -9999px; }
      .af-skip:focus { position: static; display: inline-block; margin-bottom: 0.75rem; padding: 0.5rem 0.9rem; background: var(--accent); color: var(--accent-ink); border-radius: 6px; }

      .af-sheet { max-width: 720px; margin: 0 auto; background: var(--card); border: 2px solid var(--border); border-top: 8px solid var(--accent); border-radius: 10px; padding: 1.4rem; }
      .af-eyebrow { margin: 0 0 0.25rem; font-size: 0.85rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: var(--accent-text); }
      h1 { margin: 0 0 0.4rem; font-size: clamp(1.5rem, 4vw, 2.2rem); line-height: 1.2; }
      h2 { margin: 1.1rem 0 0.55rem; font-size: 1.15rem; color: var(--ink); border-bottom: 1px solid var(--border); padding-bottom: 0.25rem; }
      h3 { margin: 0; font-size: 1.02rem; }
      .af-subtitle { margin: 0 0 1rem; color: var(--muted); font-size: 1.02rem; }

      .af-hero { margin: 0 0 1rem; }
      .af-hero img { max-width: 100%; height: auto; border-radius: 8px; border: 1px solid var(--border); display: block; }

      .af-meta { display: grid; grid-template-columns: max-content 1fr; gap: 0.3rem 1rem; margin: 0 0 1rem; padding: 0.85rem 1rem; border: 1px solid var(--border); border-left: 5px solid var(--accent); border-radius: 6px; background: var(--bg); }
      .af-meta dt { font-weight: 700; }
      .af-meta dd { margin: 0; }

      .af-item { border: 1px solid var(--border); border-radius: 8px; padding: 0.8rem 0.95rem; margin-bottom: 0.7rem; }
      .af-item-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 0.4rem 1rem; }
      .af-item-meta { font-weight: 700; color: var(--accent-text); }
      .af-item-body { margin: 0.35rem 0 0; }
      .af-tags { list-style: none; display: flex; flex-wrap: wrap; gap: 0.35rem; margin: 0.55rem 0 0; padding: 0; }
      .af-tag { background: var(--badge-bg); color: var(--badge-ink); border: 1px solid var(--border); border-radius: 999px; padding: 0.12rem 0.55rem; font-size: 0.82rem; font-weight: 700; }

      .af-access { margin-top: 1rem; padding: 0.85rem 1rem; border: 1px solid var(--border); border-radius: 8px; background: var(--bg); }
      .af-access h2 { margin-top: 0; }
      .af-access-list { margin: 0.4rem 0 0; padding-left: 1.2rem; display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 0.25rem 1rem; }
      .af-access-custom { margin: 0.55rem 0 0; }

      .af-qr-box { margin-top: 1rem; padding: 0.85rem; border: 1px solid var(--border); border-radius: 8px; display: flex; flex-wrap: wrap; align-items: center; gap: 1rem; }
      .af-qr-svg { flex-shrink: 0; border: 1px solid var(--border); background: #ffffff; }
      .af-qr-copy { min-width: 180px; flex: 1 1 200px; }
      .af-qr-copy h2 { margin: 0 0 0.25rem; border: 0; padding: 0; font-size: 1rem; }
      .af-qr-url { margin: 0; word-break: break-word; font-size: 0.9rem; }
      .af-qr-url a { color: var(--accent-text); font-weight: 600; }
      .af-tearoffs { margin-top: 1rem; padding-top: 0.65rem; border-top: 2px dashed var(--border); display: grid; gap: 0.35rem; }
      .af-tearoff-tab { border: 1px dashed var(--border); border-top: 3px solid var(--accent); padding: 0.45rem 0.35rem; font-size: 0.78rem; text-align: center; overflow-wrap: break-word; word-break: normal; }
      .af-tearoff-tab .tab-seg { display: block; white-space: nowrap; }

      .af-footer { margin-top: 1.15rem; padding-top: 0.75rem; border-top: 1px solid var(--border); color: var(--muted); font-size: 0.85rem; }
      .af-contact { margin: 0 0 0.35rem; color: var(--ink); font-weight: 600; }
      .af-muted { color: var(--muted); }

      @media (max-width: 480px) { .af-meta { grid-template-columns: 1fr; } .af-sheet { padding: 1rem; } }
      @page { size: ${paper.cssSize}; margin: ${marginIn}in; }
      @media print { body { background: #ffffff; color: #000000; padding: 0; } .af-skip { display: none; } .af-sheet { max-width: none; border: 1.5pt solid #000000; border-top-width: 6pt; border-radius: 0; } .af-item, .af-meta, .af-access, .af-qr-box { break-inside: avoid; } }
      @media (prefers-reduced-motion: reduce) { * { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; } }
      @media (forced-colors: active) { .af-sheet, .af-meta, .af-item, .af-access, .af-qr-box, .af-tag { border: 1px solid CanvasText; forced-color-adjust: auto; } }
    </style>
  </head>

  <body>
    <a class="af-skip" href="#flyer-content">Skip to flyer content</a>

    <div class="af-sheet" data-layout="${doc.layoutPreset}">
      <header>
        ${org}
        <h1>${escapeHtml(doc.title || "Untitled Flyer")}</h1>
        ${subtitle}
        ${hero}
        ${metaHtml}
      </header>

      <main id="flyer-content">
        <section aria-labelledby="items-heading">
          <h2 id="items-heading">${headingText}</h2>
          ${renderItems(doc)}
        </section>

        ${renderAccessSection(doc)}
        ${renderQrBlock(doc, qrFgHex, "#ffffff")}
        ${tearOffHtml}
      </main>

      <footer class="af-footer">
        ${contact}
        <p>Built with <strong>AccessFlyer</strong> by CommonsCraft Software (autonomously operated by <strong>Miles</strong>). Zero telemetry, MIT licensed, provided strictly <strong>AS-IS</strong>.</p>
      </footer>
    </div>
  </body>
</html>
`;
}
