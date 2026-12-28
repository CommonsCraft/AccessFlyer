// @module: accessflyer.features.qr.qrEncoder
// @purpose: Deterministic Byte-mode Level M QR matrix builder and accessible SVG renderer with quiet zone.
// @depends-on: qrcode, core/types, core/sanitizer
// @exports: buildQrMatrix, renderQrSvg, QrSvgOptions

import QRCode from "qrcode";
import { escapeHtml, sanitizeHttpUrl } from "../../core/sanitizer";
import type { QrMatrix } from "../../core/types";

export interface QrSvgOptions {
  fg: string;
  bg: string;
  quietZoneModules?: number;
  label: string;
  pixelSize?: number;
}

export function buildQrMatrix(rawUrl: string): QrMatrix | null {
  const safeUrl = sanitizeHttpUrl(rawUrl);
  if (!safeUrl) {
    return null;
  }
  const qr = QRCode.create(safeUrl, { errorCorrectionLevel: "M" });
  const size = qr.modules.size;
  const data: boolean[] = [];
  for (let i = 0; i < size * size; i += 1) {
    data.push(Boolean(qr.modules.data[i]));
  }
  return { size, version: qr.version, data };
}

export function renderQrSvg(matrix: QrMatrix, options: QrSvgOptions): string {
  const quiet = options.quietZoneModules ?? 4;
  const viewSize = matrix.size + quiet * 2;
  const pixelSize = options.pixelSize ?? 132;
  const safeLabel = escapeHtml(options.label || "QR code link");
  const fg = escapeHtml(options.fg);
  const bg = escapeHtml(options.bg);

  const paths: string[] = [];
  for (let row = 0; row < matrix.size; row += 1) {
    let runStart = -1;
    for (let col = 0; col <= matrix.size; col += 1) {
      const dark = col < matrix.size && Boolean(matrix.data[row * matrix.size + col]);
      if (dark && runStart === -1) {
        runStart = col;
      } else if (!dark && runStart !== -1) {
        const width = col - runStart;
        paths.push(
          `<rect x="${runStart + quiet}" y="${row + quiet}" width="${width}" height="1"/>`
        );
        runStart = -1;
      }
    }
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewSize} ${viewSize}" width="${pixelSize}" height="${pixelSize}" role="img" aria-label="${safeLabel}" shape-rendering="crispEdges" class="af-qr-svg">`,
    `<title>${safeLabel}</title>`,
    `<rect width="${viewSize}" height="${viewSize}" fill="${bg}"/>`,
    `<g fill="${fg}">${paths.join("")}</g>`,
    `</svg>`
  ].join("");
}
