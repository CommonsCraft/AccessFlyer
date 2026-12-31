// @module: accessflyer.features.export.pdfRegions
// @purpose: Shared vector PDF drawing helpers for QR codes, half-sheet 2-up flyers, and perforated tear-off tabs.
// @depends-on: pdf-lib, core/palette, core/sanitizer, core/types, features/qr/qrEncoder
// @exports: hexColor, wrapText, drawQrVector, renderHalfSheetRegion, renderTearOffStrip

import { degrees, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { parseHexRgb } from "../../core/palette";
import { sanitizeHttpUrl, toWinAnsiSafe } from "../../core/sanitizer";
import { ACCESSIBILITY_LABELS, type FlyerDocument } from "../../core/types";
import { buildQrMatrix } from "../qr/qrEncoder";

export function hexColor(hex: string) {
  const [r, g, b] = parseHexRgb(hex);
  return rgb(r / 255, g / 255, b / 255);
}

export function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const safe = toWinAnsiSafe(text).trim();
  if (!safe) {
    return [];
  }
  const words = safe.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines;
}

export function drawQrVector(
  page: PDFPage,
  rawUrl: string,
  x: number,
  y: number,
  boxSize: number,
  fgHex = "#000000"
): boolean {
  const matrix = buildQrMatrix(rawUrl);
  if (!matrix) {
    return false;
  }
  const quiet = 4;
  const totalModules = matrix.size + quiet * 2;
  const modulePt = boxSize / totalModules;

  page.drawRectangle({
    x,
    y,
    width: boxSize,
    height: boxSize,
    color: rgb(1, 1, 1),
    borderColor: rgb(0.1, 0.1, 0.1),
    borderWidth: 0.75
  });

  const dark = hexColor(fgHex);
  for (let row = 0; row < matrix.size; row += 1) {
    let runStart = -1;
    for (let col = 0; col <= matrix.size; col += 1) {
      const isDark = col < matrix.size && Boolean(matrix.data[row * matrix.size + col]);
      if (isDark && runStart === -1) {
        runStart = col;
      } else if (!isDark && runStart !== -1) {
        const runLen = col - runStart;
        const rx = x + (runStart + quiet) * modulePt;
        const ry = y + boxSize - (row + quiet + 1) * modulePt;
        page.drawRectangle({
          x: rx,
          y: ry,
          width: runLen * modulePt,
          height: modulePt + 0.05,
          color: dark
        });
        runStart = -1;
      }
    }
  }
  return true;
}

export function renderTearOffStrip(
  page: PDFPage,
  doc: FlyerDocument,
  margin: number,
  contentW: number,
  stripHeight: number,
  fontRegular: PDFFont,
  fontBold: PDFFont,
  accentColor: ReturnType<typeof rgb>
): void {
  const topY = margin + stripHeight;
  const tabCount = Math.max(4, Math.min(8, Math.round(doc.tearOffCount || 6)));
  const tabW = contentW / tabCount;
  const ink = rgb(0.06, 0.08, 0.11);
  const muted = rgb(0.27, 0.31, 0.36);

  page.drawLine({
    start: { x: margin, y: topY },
    end: { x: margin + contentW, y: topY },
    thickness: 0.9,
    dashArray: [5, 4],
    color: muted
  });
  page.drawText("TEAR OFF BELOW", {
    x: margin + contentW - 82,
    y: topY + 3,
    size: 6.5,
    font: fontBold,
    color: muted
  });

  const safeQr = sanitizeHttpUrl(doc.qrUrl);
  const rawLabel =
    doc.tearOffText.trim() || `${doc.title.trim()} | ${doc.footerContact.trim() || safeQr || ""}`;
  const mainLine = wrapText(rawLabel, fontBold, 8, stripHeight - 16)[0] ?? "Community Flyer";
  const subLine = safeQr
    ? (wrapText(safeQr, fontRegular, 6.2, stripHeight - 16)[0] ?? "")
    : (wrapText(doc.footerContact.trim(), fontRegular, 6.4, stripHeight - 16)[0] ?? "");

  for (let i = 0; i < tabCount; i += 1) {
    const tx = margin + i * tabW;
    if (i > 0) {
      page.drawLine({
        start: { x: tx, y: margin },
        end: { x: tx, y: topY },
        thickness: 0.75,
        dashArray: [4, 3],
        color: muted
      });
    }
    page.drawRectangle({
      x: tx + 1,
      y: topY - 4,
      width: tabW - 2,
      height: 3,
      color: accentColor
    });
    const baseX = tx + tabW * 0.44;
    page.drawText(mainLine, {
      x: baseX,
      y: margin + 8,
      size: 7.8,
      font: fontBold,
      color: ink,
      rotate: degrees(90)
    });
    if (subLine) {
      page.drawText(subLine, {
        x: baseX + 10.5,
        y: margin + 8,
        size: 6.0,
        font: fontRegular,
        color: muted,
        rotate: degrees(90)
      });
    }
  }
}

export function renderHalfSheetRegion(
  page: PDFPage,
  doc: FlyerDocument,
  margin: number,
  contentW: number,
  topY: number,
  bottomY: number,
  fontRegular: PDFFont,
  fontBold: PDFFont,
  printAccent: ReturnType<typeof rgb>,
  qrFgHex: string
): void {
  const ink = rgb(0.06, 0.08, 0.11);
  const muted = rgb(0.27, 0.31, 0.36);
  const borderCol = rgb(0.76, 0.78, 0.82);
  let y = topY;

  page.drawRectangle({ x: margin, y: y - 4, width: contentW, height: 4, color: printAccent });
  y -= 14;

  if (doc.organization.trim()) {
    page.drawText(toWinAnsiSafe(doc.organization).toUpperCase(), {
      x: margin,
      y,
      size: 7.5,
      font: fontBold,
      color: printAccent
    });
    y -= 11;
  }

  for (const line of wrapText(doc.title || "Untitled Flyer", fontBold, 14, contentW).slice(0, 2)) {
    page.drawText(line, { x: margin, y: y - 10, size: 14, font: fontBold, color: ink });
    y -= 16;
  }

  const metaParts = [doc.dateLabel.trim(), doc.location.trim(), doc.costLabel.trim()].filter(
    Boolean
  );
  if (metaParts.length > 0) {
    const metaLine = wrapText(metaParts.join("  |  "), fontRegular, 8.2, contentW - 12)[0] ?? "";
    page.drawRectangle({
      x: margin,
      y: y - 18,
      width: contentW,
      height: 18,
      color: rgb(0.96, 0.97, 0.98),
      borderColor: borderCol,
      borderWidth: 0.6
    });
    page.drawText(metaLine, { x: margin + 6, y: y - 12, size: 8.2, font: fontRegular, color: ink });
    y -= 28;
  }

  const safeQr = sanitizeHttpUrl(doc.qrUrl);
  const qrBox = 54;
  const footerTop = bottomY + (safeQr ? qrBox + 20 : 28);

  const validItems = doc.items.filter(
    (item) => item.heading.trim().length > 0 || item.body.trim().length > 0
  );
  for (const item of validItems.slice(0, 4)) {
    if (y < footerTop + 26) {
      break;
    }
    const metaStr = toWinAnsiSafe(item.meta.trim());
    const heading = metaStr
      ? `${item.heading || "Item"} (${metaStr})`
      : item.heading || "Untitled item";
    const headLine = wrapText(heading, fontBold, 9, contentW)[0] ?? "";
    page.drawText(headLine, { x: margin, y, size: 9, font: fontBold, color: ink });
    y -= 11;

    if (item.body.trim()) {
      const bodyLine = wrapText(item.body, fontRegular, 8, contentW)[0] ?? "";
      page.drawText(bodyLine, { x: margin, y, size: 8, font: fontRegular, color: muted });
      y -= 10;
    }
    y -= 4;
  }

  const accessSummary = doc.accessOptions
    .map((key) => ACCESSIBILITY_LABELS[key])
    .slice(0, 4)
    .join(" * ");
  if (accessSummary && y >= footerTop + 14) {
    page.drawText(wrapText(`Access: ${accessSummary}`, fontRegular, 7.6, contentW)[0] ?? "", {
      x: margin,
      y: footerTop + 4,
      size: 7.6,
      font: fontRegular,
      color: printAccent
    });
  }

  if (safeQr) {
    drawQrVector(page, safeQr, margin, bottomY + 14, qrBox, qrFgHex);
    const copyX = margin + qrBox + 12;
    const copyW = contentW - qrBox - 12;
    page.drawText(
      wrapText(doc.qrLabel.trim() || "Scan for accessible mobile flyer", fontBold, 8.6, copyW)[0] ??
        "",
      { x: copyX, y: bottomY + qrBox - 2, size: 8.6, font: fontBold, color: ink }
    );
    page.drawText(wrapText(safeQr, fontRegular, 7.6, copyW)[0] ?? "", {
      x: copyX,
      y: bottomY + qrBox - 14,
      size: 7.6,
      font: fontRegular,
      color: printAccent
    });
    if (doc.footerContact.trim()) {
      page.drawText(wrapText(doc.footerContact, fontRegular, 7.4, copyW)[0] ?? "", {
        x: copyX,
        y: bottomY + 20,
        size: 7.4,
        font: fontRegular,
        color: muted
      });
    }
  }

  page.drawText(
    "Made with AccessFlyer (CommonsCraft Software, operated by Miles) | Zero telemetry | MIT AS-IS",
    { x: margin, y: bottomY + 3, size: 6.4, font: fontRegular, color: muted }
  );
}
