// @module: accessflyer.features.ui.exportActions
// @purpose: Triggers local file downloads for HTML, PDF, QR SVG, and JSON exports with zero uploads.
// @depends-on: core/palette, core/sanitizer, core/storage, core/types, features/export/htmlExport, features/export/icsExport, features/export/pdfExport, features/qr/qrEncoder
// @exports: triggerDownload, exportHtmlFile, exportPdfFile, exportIcsFile, exportQrSvgFile, exportJsonFile

import { resolveSafeQrForeground } from "../../core/palette";
import { sanitizeHttpUrl, slugify } from "../../core/sanitizer";
import { serializeFlyerJson } from "../../core/storage";
import type { FlyerDocument } from "../../core/types";
import { buildAccessibleHtmlFlyer } from "../export/htmlExport";
import { buildEventIcs } from "../export/icsExport";
import { buildPrintPdfFlyer } from "../export/pdfExport";
import { buildQrMatrix, renderQrSvg } from "../qr/qrEncoder";

export function triggerDownload(filename: string, content: BlobPart, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportHtmlFile(doc: FlyerDocument): string {
  const filename = `${slugify(doc.title)}.html`;
  const html = buildAccessibleHtmlFlyer(doc);
  triggerDownload(filename, html, "text/html;charset=utf-8");
  return filename;
}

export async function exportPdfFile(doc: FlyerDocument): Promise<string> {
  const filename = `${slugify(doc.title)}.pdf`;
  const bytes = await buildPrintPdfFlyer(doc);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  triggerDownload(filename, copy.buffer, "application/pdf");
  return filename;
}

export function exportIcsFile(doc: FlyerDocument): string | null {
  const ics = buildEventIcs(doc);
  if (!ics) {
    return null;
  }
  const filename = `${slugify(doc.title)}.ics`;
  triggerDownload(filename, ics, "text/calendar;charset=utf-8");
  return filename;
}

export function exportQrSvgFile(doc: FlyerDocument): string | null {
  const safeUrl = sanitizeHttpUrl(doc.qrUrl);
  if (!safeUrl) {
    return null;
  }
  const matrix = buildQrMatrix(safeUrl);
  if (!matrix) {
    return null;
  }
  const qrFg = resolveSafeQrForeground(doc.qrForeground).hex;
  const filename = `${slugify(doc.title)}-qr.svg`;
  const svg = renderQrSvg(matrix, {
    fg: qrFg,
    bg: "#ffffff",
    quietZoneModules: 4,
    label: `QR code linking to ${safeUrl}`,
    pixelSize: 256
  });
  triggerDownload(filename, svg, "image/svg+xml;charset=utf-8");
  return filename;
}

export function exportJsonFile(doc: FlyerDocument): string {
  const filename = `${slugify(doc.title)}.accessflyer.json`;
  triggerDownload(filename, serializeFlyerJson(doc), "application/json;charset=utf-8");
  return filename;
}
