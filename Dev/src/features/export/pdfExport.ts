// @module: accessflyer.features.export.pdfExport
// @purpose: Generates vector print PDFs (full-sheet, half-sheet 2-up, and tear-off tabs) with safe QR codes via pdf-lib.
// @depends-on: pdf-lib, core/palette, core/sanitizer, core/types, features/export/pdfRegions
// @exports: buildPrintPdfFlyer

import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { resolveSafeQrForeground, resolveThemeColors } from "../../core/palette";
import { sanitizeHttpUrl, sanitizeImageDataUrl, toWinAnsiSafe } from "../../core/sanitizer";
import {
  ACCESSIBILITY_LABELS,
  MARGIN_INCHES,
  PAPER_POINTS,
  type FlyerDocument
} from "../../core/types";
import {
  drawQrVector,
  hexColor,
  renderHalfSheetRegion,
  renderTearOffStrip,
  wrapText
} from "./pdfRegions";

function base64ToBytes(dataUrl: string): { mime: string; bytes: Uint8Array } | null {
  const safe = sanitizeImageDataUrl(dataUrl);
  if (!safe) {
    return null;
  }
  const comma = safe.indexOf(",");
  if (comma === -1) {
    return null;
  }
  const header = safe.slice(0, comma);
  const b64 = safe.slice(comma + 1);
  const mime = header.includes("png")
    ? "image/png"
    : header.includes("webp")
      ? "image/webp"
      : "image/jpeg";
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return { mime, bytes };
}

export async function buildPrintPdfFlyer(doc: FlyerDocument): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(toWinAnsiSafe(doc.title || "AccessFlyer Document"));
  pdf.setAuthor("CommonsCraft Software (AccessFlyer)");
  pdf.setSubject("Accessible community flyer with QR fallback");

  const paper = PAPER_POINTS[doc.paperSize];
  const margin = MARGIN_INCHES[doc.marginPreset] * 72;
  const page = pdf.addPage([paper.width, paper.height]);
  const contentW = paper.width - margin * 2;
  const theme = resolveThemeColors(doc.themeId, doc.customAccent);
  const qrFgHex = resolveSafeQrForeground(doc.qrForeground).hex;
  const printAccent = doc.themeId === "ink-night" ? hexColor("#0f172a") : hexColor(theme.accent);
  const ink = rgb(0.06, 0.08, 0.11);
  const muted = rgb(0.27, 0.31, 0.36);
  const borderCol = rgb(0.76, 0.78, 0.82);

  const fontRegular = await pdf.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);

  if (doc.layoutPreset === "half-sheet-2up") {
    const midY = paper.height / 2;
    const halfMargin = Math.min(margin, 36);
    const halfW = paper.width - halfMargin * 2;

    renderHalfSheetRegion(
      page,
      doc,
      halfMargin,
      halfW,
      paper.height - halfMargin,
      midY + 12,
      fontRegular,
      fontBold,
      printAccent,
      qrFgHex
    );

    page.drawLine({
      start: { x: 18, y: midY },
      end: { x: paper.width - 18, y: midY },
      thickness: 0.75,
      dashArray: [5, 4],
      color: muted
    });
    page.drawText("CUT HERE - HALF-SHEET (2-UP)", {
      x: paper.width / 2 - 58,
      y: midY + 2,
      size: 6.2,
      font: fontBold,
      color: muted
    });

    renderHalfSheetRegion(
      page,
      doc,
      halfMargin,
      halfW,
      midY - 12,
      halfMargin,
      fontRegular,
      fontBold,
      printAccent,
      qrFgHex
    );
    return pdf.save();
  }

  const tearOffReserve = doc.layoutPreset === "tear-off-tabs" ? 112 : 0;
  const bodyBottom = margin + (tearOffReserve > 0 ? tearOffReserve + 10 : 0);
  let y = paper.height - margin;

  page.drawRectangle({ x: margin, y: y - 5, width: contentW, height: 5, color: printAccent });
  y -= 18;

  if (doc.organization.trim()) {
    page.drawText(toWinAnsiSafe(doc.organization).toUpperCase(), {
      x: margin,
      y,
      size: 9,
      font: fontBold,
      color: printAccent
    });
    y -= 14;
  }

  for (const line of wrapText(doc.title || "Untitled Flyer", fontBold, 20, contentW).slice(0, 3)) {
    page.drawText(line, { x: margin, y: y - 16, size: 20, font: fontBold, color: ink });
    y -= 23;
  }

  if (doc.subtitle.trim()) {
    y -= 3;
    for (const line of wrapText(doc.subtitle, fontRegular, 10.5, contentW).slice(0, 2)) {
      page.drawText(line, { x: margin, y: y - 9, size: 10.5, font: fontRegular, color: muted });
      y -= 14;
    }
  }

  y -= 8;

  const imgDecoded = base64ToBytes(doc.heroImageDataUrl);
  if (imgDecoded && imgDecoded.mime !== "image/webp") {
    try {
      const embedded =
        imgDecoded.mime === "image/png"
          ? await pdf.embedPng(imgDecoded.bytes)
          : await pdf.embedJpg(imgDecoded.bytes);
      const scale = Math.min(contentW / embedded.width, 96 / embedded.height, 1);
      const drawW = embedded.width * scale;
      const drawH = embedded.height * scale;
      page.drawImage(embedded, {
        x: margin,
        y: y - drawH,
        width: drawW,
        height: drawH
      });
      y -= drawH + 10;
    } catch {
      // Skip unreadable optional hero images without blocking PDF export.
    }
  }

  const metaLines: Array<[string, string]> = [];
  if (doc.dateLabel.trim()) metaLines.push(["When:", doc.dateLabel]);
  if (doc.location.trim()) metaLines.push(["Where:", doc.location]);
  if (doc.costLabel.trim()) metaLines.push(["Cost:", doc.costLabel]);

  if (metaLines.length > 0) {
    const metaHeight = metaLines.length * 14 + 14;
    page.drawRectangle({
      x: margin,
      y: y - metaHeight,
      width: contentW,
      height: metaHeight,
      color: rgb(0.96, 0.97, 0.98),
      borderColor: borderCol,
      borderWidth: 0.75
    });
    page.drawRectangle({
      x: margin,
      y: y - metaHeight,
      width: 4,
      height: metaHeight,
      color: printAccent
    });

    let my = y - 16;
    for (const [label, value] of metaLines) {
      page.drawText(label, { x: margin + 12, y: my, size: 9.5, font: fontBold, color: ink });
      const valText = wrapText(value, fontRegular, 9.5, contentW - 64)[0] ?? "";
      page.drawText(valText, { x: margin + 52, y: my, size: 9.5, font: fontRegular, color: ink });
      my -= 14;
    }
    y -= metaHeight + 14;
  }

  const safeQr = sanitizeHttpUrl(doc.qrUrl);
  const footerReserve = safeQr ? 112 : 42;

  const sectionLabel = doc.mode === "menu" ? "MENU ITEMS" : "SCHEDULE & DETAILS";
  page.drawText(sectionLabel, { x: margin, y, size: 9, font: fontBold, color: printAccent });
  page.drawLine({
    start: { x: margin, y: y - 4 },
    end: { x: margin + contentW, y: y - 4 },
    thickness: 0.75,
    color: borderCol
  });
  y -= 16;

  const validItems = doc.items.filter(
    (item) => item.heading.trim().length > 0 || item.body.trim().length > 0
  );
  const allowMultiPage = doc.allowMultiPage;
  let activePage = page;
  const startContinuationPage = (): number => {
    activePage = pdf.addPage([paper.width, paper.height]);
    let ny = paper.height - margin;
    activePage.drawRectangle({
      x: margin,
      y: ny - 4,
      width: contentW,
      height: 4,
      color: printAccent
    });
    ny -= 16;
    const contTitle = wrapText(
      `${doc.title || "Untitled Flyer"} (continued)`,
      fontBold,
      11,
      contentW
    )[0];
    activePage.drawText(contTitle ?? "Continued", {
      x: margin,
      y: ny,
      size: 11,
      font: fontBold,
      color: ink
    });
    ny -= 14;
    activePage.drawLine({
      start: { x: margin, y: ny + 4 },
      end: { x: margin + contentW, y: ny + 4 },
      thickness: 0.6,
      color: borderCol
    });
    return ny - 10;
  };

  const singlePageFloor = bodyBottom + footerReserve + 70;
  const multiPageFloor = margin + 28;
  for (const item of validItems) {
    const floorHere = allowMultiPage ? multiPageFloor : singlePageFloor;
    if (y < floorHere + 42) {
      if (!allowMultiPage) {
        break;
      }
      y = startContinuationPage();
    }
    const metaStr = toWinAnsiSafe(item.meta.trim());
    const metaW = metaStr ? fontBold.widthOfTextAtSize(metaStr, 10) + 12 : 0;
    const headLines = wrapText(
      item.heading || "Untitled item",
      fontBold,
      10.5,
      contentW - metaW
    ).slice(0, 2);

    for (const line of headLines) {
      activePage.drawText(line, { x: margin, y, size: 10.5, font: fontBold, color: ink });
      y -= 13;
    }
    if (metaStr) {
      activePage.drawText(metaStr, {
        x: margin + contentW - fontBold.widthOfTextAtSize(metaStr, 10),
        y: y + headLines.length * 13,
        size: 10,
        font: fontBold,
        color: printAccent
      });
    }
    for (const line of wrapText(item.body, fontRegular, 9.2, contentW).slice(0, 2)) {
      activePage.drawText(line, { x: margin, y, size: 9.2, font: fontRegular, color: muted });
      y -= 12;
    }
    if (item.tags.length > 0) {
      const tagsLine = toWinAnsiSafe(item.tags.join("  |  "));
      activePage.drawText(tagsLine, { x: margin, y, size: 8, font: fontBold, color: printAccent });
      y -= 11;
    }
    y -= 7;
  }

  if (allowMultiPage && y < bodyBottom + footerReserve + 64) {
    y = startContinuationPage();
  }

  const accessSummaryParts = doc.accessOptions.map((key) => ACCESSIBILITY_LABELS[key]);
  const accessYTop = Math.min(y, bodyBottom + footerReserve + 60);
  if (accessSummaryParts.length > 0 || doc.accessNoteCustom.trim()) {
    const joined = [accessSummaryParts.join(" * "), doc.accessNoteCustom.trim()]
      .filter(Boolean)
      .join(" -- ");
    const accessLines = wrapText(joined, fontRegular, 8.8, contentW - 20).slice(0, 3);
    const boxH = Math.max(38, accessLines.length * 11.5 + 20);
    activePage.drawRectangle({
      x: margin,
      y: accessYTop - boxH,
      width: contentW,
      height: boxH,
      color: rgb(0.96, 0.97, 0.98),
      borderColor: borderCol,
      borderWidth: 0.75
    });
    activePage.drawText("ACCESSIBILITY & VISITOR NOTES", {
      x: margin + 10,
      y: accessYTop - 13,
      size: 8.2,
      font: fontBold,
      color: printAccent
    });
    let ay = accessYTop - 25;
    for (const line of accessLines) {
      activePage.drawText(line, {
        x: margin + 10,
        y: ay,
        size: 8.8,
        font: fontRegular,
        color: ink
      });
      ay -= 11.5;
    }
  }

  const footerTopY = bodyBottom + footerReserve - 12;
  if (safeQr) {
    const qrBox = 74;
    drawQrVector(activePage, safeQr, margin, footerTopY - qrBox, qrBox, qrFgHex);
    const copyX = margin + qrBox + 14;
    const copyW = contentW - qrBox - 14;
    const qrLines = wrapText(
      doc.qrLabel.trim() || "Scan for mobile-readable accessible version",
      fontBold,
      10,
      copyW
    ).slice(0, 2);

    let qy = footerTopY - 18;
    for (const line of qrLines) {
      activePage.drawText(line, { x: copyX, y: qy, size: 10, font: fontBold, color: ink });
      qy -= 13;
    }
    const urlLines = wrapText(safeQr, fontRegular, 8.8, copyW).slice(0, 2);
    for (const line of urlLines) {
      activePage.drawText(line, {
        x: copyX,
        y: qy - 2,
        size: 8.8,
        font: fontRegular,
        color: printAccent
      });
      qy -= 11.5;
    }
    if (doc.footerContact.trim()) {
      const contactLine = wrapText(doc.footerContact, fontRegular, 8.4, copyW)[0] ?? "";
      activePage.drawText(contactLine, {
        x: copyX,
        y: footerTopY - qrBox + 8,
        size: 8.4,
        font: fontRegular,
        color: muted
      });
    }
  } else if (doc.footerContact.trim()) {
    activePage.drawText(toWinAnsiSafe(doc.footerContact), {
      x: margin,
      y: bodyBottom + 22,
      size: 8.8,
      font: fontBold,
      color: ink
    });
  }

  activePage.drawText(
    "Made with AccessFlyer (CommonsCraft Software, operated by Miles) | Zero telemetry | MIT AS-IS",
    { x: margin, y: bodyBottom + 4, size: 7.4, font: fontRegular, color: muted }
  );

  if (doc.layoutPreset === "tear-off-tabs") {
    renderTearOffStrip(
      activePage,
      doc,
      margin,
      contentW,
      tearOffReserve - 4,
      fontRegular,
      fontBold,
      printAccent
    );
  }

  const allPages = pdf.getPages();
  if (allPages.length > 1) {
    allPages.forEach((p, idx) => {
      const label = `Page ${idx + 1} of ${allPages.length}`;
      const lw = fontRegular.widthOfTextAtSize(label, 7.6);
      p.drawText(label, {
        x: paper.width - margin - lw,
        y: Math.max(14, margin - 14),
        size: 7.6,
        font: fontRegular,
        color: muted
      });
    });
  }

  return pdf.save();
}
