// @module: accessflyer.tests.qrAndExport
// @purpose: Tests QR SVG output, WCAG HTML export security/disclosures, JSON round-trip, and PDF bytes.
// @depends-on: vitest, pdf-lib, src/core/samples, src/core/storage, src/features/qr/qrEncoder, src/features/export/*
// @exports: none

import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { cloneSample } from "../src/core/samples";
import { parseFlyerJson, serializeFlyerJson } from "../src/core/storage";
import { buildAccessibleHtmlFlyer } from "../src/features/export/htmlExport";
import { buildPrintPdfFlyer } from "../src/features/export/pdfExport";
import { buildQrMatrix, renderQrSvg } from "../src/features/qr/qrEncoder";

describe("QR matrix and SVG rendering", () => {
  it("generates valid Byte-mode Level M QR SVG with 4-module quiet zone", () => {
    const matrix = buildQrMatrix("https://oakwoodtools.example.org/jan-repair-swap");
    expect(matrix).not.toBeNull();
    expect(matrix!.size).toBe(17 + matrix!.version * 4);
    const svg = renderQrSvg(matrix!, {
      fg: "#000000",
      bg: "#ffffff",
      quietZoneModules: 4,
      label: "Repair Swap QR"
    });
    const expectedView = matrix!.size + 8;
    expect(svg).toContain(`viewBox="0 0 ${expectedView} ${expectedView}"`);
    expect(svg).toContain('role="img"');
    expect(svg).toContain("<title>Repair Swap QR</title>");
  });

  it("rejects non-HTTP QR links", () => {
    expect(buildQrMatrix("javascript:alert(1)")).toBeNull();
    expect(buildQrMatrix("")).toBeNull();
  });
});

describe("Accessible HTML and Print PDF exports", () => {
  it("emits semantic WCAG HTML with AI disclosure, AS-IS notice, and zero XSS", () => {
    const doc = cloneSample("corner-cafe-menu");
    doc.title = 'Cafe <script>alert("xss")</script>';
    doc.heroImageDataUrl = "data:image/svg+xml;base64,PHN2Zz4=";
    const html = buildAccessibleHtmlFlyer(doc);
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("data:image/svg+xml");
    expect(html).toContain('class="af-skip" href="#flyer-content"');
    expect(html).toContain("forced-colors: active");
    expect(html).toContain("prefers-reduced-motion: reduce");
    expect(html).toContain("@page { size: letter; margin: 0.75in; }");
    expect(html).toContain("autonomously operated by <strong>Miles</strong>");
    expect(html).toContain("AS-IS");
  });

  it("generates parseable US Letter and A4 PDFs via pdf-lib", async () => {
    const letterBytes = await buildPrintPdfFlyer(cloneSample("tool-library-swap"));
    const letterDoc = await PDFDocument.load(letterBytes);
    const letterPage = letterDoc.getPage(0);
    expect(letterPage.getWidth()).toBeCloseTo(612, 1);
    expect(letterPage.getHeight()).toBeCloseTo(792, 1);

    const a4Bytes = await buildPrintPdfFlyer(cloneSample("free-produce-pantry"));
    const a4Doc = await PDFDocument.load(a4Bytes);
    const a4Page = a4Doc.getPage(0);
    expect(a4Page.getWidth()).toBeCloseTo(595.28, 1);
    expect(a4Page.getHeight()).toBeCloseTo(841.89, 1);
  });

  it("round-trips documents through JSON and strips unsafe image URLs", () => {
    const original = cloneSample("library-town-hall");
    const parsed = parseFlyerJson(serializeFlyerJson(original));
    expect(parsed.title).toBe(original.title);
    expect(parsed.items).toHaveLength(original.items.length);

    const tampered = JSON.parse(serializeFlyerJson(original)) as Record<string, unknown>;
    tampered["heroImageDataUrl"] = "data:image/svg+xml;base64,PHN2Zz4=";
    const cleaned = parseFlyerJson(JSON.stringify(tampered));
    expect(cleaned.heroImageDataUrl).toBe("");
  });
});
