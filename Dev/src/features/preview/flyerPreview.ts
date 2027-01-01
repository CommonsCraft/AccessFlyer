// @module: accessflyer.features.preview.flyerPreview
// @purpose: Renders the live accessible flyer preview sheet with paper framing and inline QR code.
// @depends-on: core/palette, core/sanitizer, core/types, features/qr/qrEncoder
// @exports: renderFlyerPreview

import { contrastRatio, resolveSafeQrForeground, resolveThemeColors } from "../../core/palette";
import { escapeHtml, sanitizeHttpUrl, sanitizeImageDataUrl } from "../../core/sanitizer";
import {
  ACCESSIBILITY_LABELS,
  LAYOUT_LABELS,
  MARGIN_INCHES,
  type FlyerDocument
} from "../../core/types";
import { buildQrMatrix, renderQrSvg } from "../qr/qrEncoder";

export function renderFlyerPreview(doc: FlyerDocument): string {
  const theme = resolveThemeColors(doc.themeId, doc.customAccent);
  const qrFgHex = resolveSafeQrForeground(doc.qrForeground).hex;
  const safeImg = sanitizeImageDataUrl(doc.heroImageDataUrl);
  const safeUrl = sanitizeHttpUrl(doc.qrUrl);
  const qrMatrix = safeUrl ? buildQrMatrix(safeUrl) : null;

  const accentReadable = contrastRatio(theme.accent, theme.surfaceBg) >= 4.5;
  const accentLink = accentReadable ? theme.accent : theme.ink;

  const styleVars = [
    `--pv-bg:${theme.surfaceBg}`,
    `--pv-panel:${theme.pageBg}`,
    `--pv-ink:${theme.ink}`,
    `--pv-muted:${theme.muted}`,
    `--pv-accent:${theme.accent}`,
    `--pv-accent-text:${accentLink}`,
    `--pv-accent-ink:${theme.accentInk}`,
    `--pv-border:${theme.border}`,
    `--pv-badge-bg:${theme.badgeBg}`,
    `--pv-badge-ink:${theme.badgeInk}`
  ].join(";");

  const paperLabel = doc.paperSize === "letter" ? "US Letter (8.5 × 11 in)" : "A4 (210 × 297 mm)";
  const marginLabel = `${MARGIN_INCHES[doc.marginPreset].toFixed(2)} in margins`;
  const layoutLabel = LAYOUT_LABELS[doc.layoutPreset];

  const metaItems = [
    doc.dateLabel.trim() ? `<dt>When</dt><dd>${escapeHtml(doc.dateLabel)}</dd>` : "",
    doc.location.trim() ? `<dt>Where</dt><dd>${escapeHtml(doc.location)}</dd>` : "",
    doc.costLabel.trim() ? `<dt>Cost</dt><dd>${escapeHtml(doc.costLabel)}</dd>` : ""
  ]
    .filter(Boolean)
    .join("");

  const itemsHtml = doc.items
    .filter((item) => item.heading.trim() || item.body.trim())
    .map((item) => {
      const tags = item.tags.length
        ? `<ul class="pv-tags">${item.tags.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ul>`
        : "";
      return [
        `<article class="pv-item">`,
        `<div class="pv-item-head"><strong>${escapeHtml(item.heading || "Untitled item")}</strong><span>${escapeHtml(item.meta)}</span></div>`,
        item.body.trim() ? `<p>${escapeHtml(item.body)}</p>` : "",
        tags,
        `</article>`
      ].join("");
    })
    .join("");

  const accessLabels = doc.accessOptions.map((key) => ACCESSIBILITY_LABELS[key]);
  const accessHtml =
    accessLabels.length > 0 || doc.accessNoteCustom.trim()
      ? [
          `<div class="pv-access">`,
          `<h3>Accessibility &amp; Visitor Notes</h3>`,
          accessLabels.length
            ? `<ul>${accessLabels.map((l) => `<li>${escapeHtml(l)}</li>`).join("")}</ul>`
            : "",
          doc.accessNoteCustom.trim() ? `<p>${escapeHtml(doc.accessNoteCustom)}</p>` : "",
          `</div>`
        ].join("")
      : "";

  const qrHtml =
    safeUrl && qrMatrix
      ? [
          `<div class="pv-qr">`,
          renderQrSvg(qrMatrix, {
            fg: qrFgHex,
            bg: "#ffffff",
            quietZoneModules: 4,
            label: `QR code linking to ${safeUrl}`,
            pixelSize: 108
          }),
          `<div><strong>${escapeHtml(doc.qrLabel || "Scan for mobile-readable flyer")}</strong>`,
          `<p class="pv-url">${escapeHtml(safeUrl)}</p>`,
          doc.footerContact.trim()
            ? `<p class="pv-contact">${escapeHtml(doc.footerContact)}</p>`
            : "",
          `</div></div>`
        ].join("")
      : `<div class="pv-qr pv-qr-empty"><strong>QR link missing or invalid</strong><p>Add an https:// or http:// address to embed a scannable QR code.</p></div>`;

  const tabCount = Math.max(4, Math.min(8, Math.round(doc.tearOffCount || 6)));
  const tabLabel =
    doc.tearOffText.trim() || `${doc.title.trim() || "Flyer"} | ${doc.footerContact.trim() || ""}`;
  const tabSegments = tabLabel
    .split(/\s*[·|]\s*/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((seg) => `<span class="tab-seg">${escapeHtml(seg)}</span>`)
    .join("");
  const layoutExtraHtml =
    doc.layoutPreset === "half-sheet-2up"
      ? `<div class="pv-cut-banner">Cut Line: PDF exports 2 identical half-sheet flyers per page</div>`
      : doc.layoutPreset === "tear-off-tabs"
        ? `<div class="pv-tearoff-strip" aria-label="Tear-off pull tabs preview" style="grid-template-columns:repeat(${tabCount},minmax(0,1fr))">${Array.from(
            { length: tabCount },
            (_, idx) =>
              `<div class="pv-tearoff-tab"><span class="tab-num">Tab ${idx + 1}</span><strong>${tabSegments}</strong></div>`
          ).join("")}</div>`
        : "";

  return [
    `<p class="preview-meta">${layoutLabel} - ${paperLabel} - ${marginLabel}${doc.allowMultiPage && doc.layoutPreset !== "half-sheet-2up" ? " - Multi-page" : ""}</p>`,
    `<div class="pv-sheet" style="${styleVars}">`,
    doc.organization.trim() ? `<p class="pv-eyebrow">${escapeHtml(doc.organization)}</p>` : "",
    `<h3 class="pv-title">${escapeHtml(doc.title || "Untitled Flyer")}</h3>`,
    doc.subtitle.trim() ? `<p class="pv-sub">${escapeHtml(doc.subtitle)}</p>` : "",
    safeImg
      ? `<img class="pv-hero" src="${escapeHtml(safeImg)}" alt="${escapeHtml(doc.heroImageAlt || doc.title)}" />`
      : "",
    metaItems ? `<dl class="pv-meta">${metaItems}</dl>` : "",
    `<div class="pv-items">${itemsHtml || `<p class="pv-empty">Add an item block to populate the flyer.</p>`}</div>`,
    accessHtml,
    qrHtml,
    layoutExtraHtml,
    `</div>`
  ].join("");
}
