// @module: accessflyer.features.audit.wcagAudit
// @purpose: Seven-point WCAG 2.2 AA, print-safety, and QR-readiness preflight checks.
// @depends-on: core/palette, core/sanitizer, core/types
// @exports: runWcagAudit, countFlyerCharacters

import {
  contrastRatio,
  isValidHexColor,
  resolveSafeQrForeground,
  resolveThemeColors
} from "../../core/palette";
import { sanitizeHttpUrl } from "../../core/sanitizer";
import { LAYOUT_LABELS, MARGIN_INCHES, type FlyerDocument, type WcagCheck } from "../../core/types";

export function countFlyerCharacters(doc: FlyerDocument): number {
  let total =
    doc.title.length +
    doc.subtitle.length +
    doc.organization.length +
    doc.dateLabel.length +
    doc.location.length +
    doc.costLabel.length +
    doc.accessNoteCustom.length +
    doc.footerContact.length;
  for (const item of doc.items) {
    total += item.heading.length + item.meta.length + item.body.length;
    for (const tag of item.tags) {
      total += tag.length;
    }
  }
  return total;
}

export function runWcagAudit(doc: FlyerDocument): WcagCheck[] {
  const theme = resolveThemeColors(doc.themeId, doc.customAccent);
  const nonEmptyItems = doc.items.filter(
    (item) => item.heading.trim().length > 0 || item.body.trim().length > 0
  );
  const hasTitleAndBody = doc.title.trim().length > 0 && nonEmptyItems.length > 0;

  const bodyRatio = contrastRatio(theme.ink, theme.surfaceBg);
  const mutedRatio = contrastRatio(theme.muted, theme.surfaceBg);
  const textPassed = bodyRatio >= 4.5 && mutedRatio >= 4.5;
  const textGrade = bodyRatio >= 7.0 ? "AAA" : "AA";

  const accentValid = !doc.customAccent.trim() || isValidHexColor(doc.customAccent);
  const accentOnSurface = contrastRatio(theme.accent, theme.surfaceBg);
  const accentInkRatio = contrastRatio(theme.accentInk, theme.accent);
  const uiPassed = accentValid && accentOnSurface >= 4.5 && accentInkRatio >= 4.5;

  const hasImage = doc.heroImageDataUrl.trim().length > 0;
  const altClean = doc.heroImageAlt.trim();
  const imagePassed = !hasImage || altClean.length >= 5;

  const hasAccessNote = doc.accessOptions.length > 0 || doc.accessNoteCustom.trim().length > 0;
  const hasCoreMeta =
    doc.mode === "menu"
      ? nonEmptyItems.some((item) => item.meta.trim().length > 0 || item.tags.length > 0)
      : doc.dateLabel.trim().length > 0 && doc.location.trim().length > 0;
  const accessPassed = hasAccessNote && hasCoreMeta;

  const marginInches = MARGIN_INCHES[doc.marginPreset];
  const charCount = countFlyerCharacters(doc);
  const multiPageActive = doc.allowMultiPage && doc.layoutPreset !== "half-sheet-2up";
  const maxItems = multiPageActive
    ? 40
    : doc.layoutPreset === "half-sheet-2up"
      ? 6
      : doc.layoutPreset === "tear-off-tabs"
        ? 8
        : 12;
  const maxChars = multiPageActive
    ? 9000
    : doc.layoutPreset === "half-sheet-2up"
      ? 1400
      : doc.layoutPreset === "tear-off-tabs"
        ? 2000
        : 2800;
  const tabsValid =
    doc.layoutPreset !== "tear-off-tabs" || (doc.tearOffCount >= 4 && doc.tearOffCount <= 8);
  const layoutPassed =
    marginInches >= 0.5 && nonEmptyItems.length <= maxItems && charCount <= maxChars && tabsValid;

  const safeQr = sanitizeHttpUrl(doc.qrUrl);
  const qrFg = resolveSafeQrForeground(doc.qrForeground);
  const qrFgOk = qrFg.valid && qrFg.contrast >= 7.0;
  const qrPassed = safeQr !== null && accentOnSurface >= 4.5 && qrFgOk;

  return [
    {
      id: "title-content",
      label: "Title and items",
      criterion: "1.3.1 / 2.4.6",
      passed: hasTitleAndBody,
      detail: hasTitleAndBody
        ? `Heading present with ${nonEmptyItems.length} structured item${nonEmptyItems.length === 1 ? "" : "s"}.`
        : "Add a flyer title and at least one non-empty item block."
    },
    {
      id: "text-contrast",
      label: "Body text contrast",
      criterion: "1.4.3",
      passed: textPassed,
      detail: `Body ${bodyRatio.toFixed(1)}:1 (${textGrade}), secondary ${mutedRatio.toFixed(1)}:1 on card surface.`
    },
    {
      id: "ui-contrast",
      label: "Accent text & badge contrast",
      criterion: "1.4.3 / 1.4.11",
      passed: uiPassed,
      detail: accentValid
        ? `Accent ${accentOnSurface.toFixed(1)}:1 on card (4.5:1 text / 3.0:1 UI min); badge ink ${accentInkRatio.toFixed(1)}:1.`
        : "Enter a valid 6-digit hex color like #1d4ed8."
    },
    {
      id: "image-alt",
      label: "Image alt text",
      criterion: "1.1.1",
      passed: imagePassed,
      detail: !hasImage
        ? "Text-only flyer — no image alt text required."
        : imagePassed
          ? `Alt text ready (${altClean.length} characters).`
          : "Add descriptive alt text (at least 5 characters) for the uploaded image."
    },
    {
      id: "access-notes",
      label: "Details and access notes",
      criterion: "1.3.1 / 3.3.2",
      passed: accessPassed,
      detail: accessPassed
        ? `${doc.accessOptions.length} access tag${doc.accessOptions.length === 1 ? "" : "s"} plus ${doc.mode === "menu" ? "menu prices/tags" : "date and location"}.`
        : doc.mode === "menu"
          ? "Add at least one price/tag and one accessibility or allergen note."
          : "Add date/time, location, and at least one accessibility note."
    },
    {
      id: "print-layout",
      label: multiPageActive ? "Multi-page print safety" : "One-sheet print safety",
      criterion: "Print Safety",
      passed: layoutPassed,
      detail: layoutPassed
        ? `${LAYOUT_LABELS[doc.layoutPreset]}, ${doc.paperSize === "letter" ? "US Letter" : "A4"}, ${marginInches.toFixed(2)} in margins, ${charCount}/${maxChars} chars${multiPageActive ? " (multi-page)" : ""}.`
        : `Trim to <= ${maxItems} items and <= ${maxChars} chars for ${LAYOUT_LABELS[doc.layoutPreset]} (${nonEmptyItems.length} items, ${charCount} chars).`
    },
    {
      id: "qr-readiness",
      label: "QR link, quiet zone & scan contrast",
      criterion: "2.4.4 / Quiet Zone",
      passed: qrPassed,
      detail:
        safeQr === null
          ? "Provide a valid https:// or http:// link for the accessible web flyer QR code."
          : !qrFg.valid
            ? "QR foreground must be a 6-digit hex color like #000000 (preview and export fall back to #000000)."
            : qrFg.contrast < 7.0
              ? `QR foreground contrast ${qrFg.contrast.toFixed(1)}:1 is under 7.0:1 scan min (preview and export fall back to #000000).`
              : accentOnSurface >= 4.5
                ? `Clear link label, 4-module quiet zone, and QR contrast ${qrFg.contrast.toFixed(1)}:1 on white.`
                : "Clear link label and 4-module quiet zone; fallback URL switched to dark ink because accent is under 4.5:1."
    }
  ];
}
