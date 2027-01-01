// @module: accessflyer.tests.qrAndExport
// @purpose: Tests QR SVG output, WCAG HTML export security/disclosures, JSON round-trip, and PDF bytes.
// @depends-on: vitest, pdf-lib, src/core/samples, src/core/storage, src/features/qr/qrEncoder, src/features/export/*
// @exports: none

import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { cloneSample } from "../src/core/samples";
import { parseFlyerJson, serializeFlyerJson } from "../src/core/storage";
import { buildAccessibleHtmlFlyer } from "../src/features/export/htmlExport";
import { buildEventIcs, foldIcsLine } from "../src/features/export/icsExport";
import { buildPrintPdfFlyer } from "../src/features/export/pdfExport";
import { runWcagAudit } from "../src/features/audit/wcagAudit";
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
    expect(cleaned.layoutPreset).toBe("full-sheet");
    expect(cleaned.qrForeground).toBe("#000000");

    delete tampered["layoutPreset"];
    delete tampered["tearOffCount"];
    delete tampered["qrForeground"];
    const legacy = parseFlyerJson(JSON.stringify(tampered));
    expect(legacy.layoutPreset).toBe("full-sheet");
    expect(legacy.tearOffCount).toBe(6);
    expect(legacy.qrForeground).toBe("#000000");
  });

  it("generates half-sheet 2-up and tear-off tab PDFs and HTML tear-off strips", async () => {
    const half = cloneSample("tool-library-swap");
    half.layoutPreset = "half-sheet-2up";
    half.qrForeground = "#1e3a8a";
    const halfBytes = await buildPrintPdfFlyer(half);
    const halfPdf = await PDFDocument.load(halfBytes);
    expect(halfPdf.getPageCount()).toBe(1);
    expect(halfBytes.byteLength).toBeGreaterThan(2500);

    const tear = cloneSample("corner-cafe-menu");
    tear.layoutPreset = "tear-off-tabs";
    tear.tearOffCount = 6;
    const tearBytes = await buildPrintPdfFlyer(tear);
    const tearPdf = await PDFDocument.load(tearBytes);
    expect(tearPdf.getPageCount()).toBe(1);
    const tearHtml = buildAccessibleHtmlFlyer(tear);
    expect(tearHtml).toContain('data-layout="tear-off-tabs"');
    expect(tearHtml).toContain("af-tearoff-tab");
    expect(tearHtml).toContain('class="tab-seg"');
  });

  it("generates RFC 5545 .ics calendar invites with escaping and CRLF folding", () => {
    const doc = cloneSample("tool-library-swap");
    doc.title = "Swap, Mending; Workshop";
    const ics = buildEventIcs(doc);
    expect(ics).not.toBeNull();
    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).toContain("SUMMARY:Swap\\, Mending\\; Workshop");
    expect(ics).toContain("DTSTART:20270116T100000");
    expect(ics).toContain("DTEND:20270116T140000");
    expect(ics).toContain("END:VCALENDAR\r\n");

    const folded = foldIcsLine("DESCRIPTION:" + "A".repeat(120));
    expect(folded.split("\r\n").every((part) => part.length <= 75)).toBe(true);

    const noDate = cloneSample("corner-cafe-menu");
    expect(buildEventIcs(noDate)).toBeNull();

    const badRange = cloneSample("tool-library-swap");
    badRange.eventEndIso = "2027-01-16T09:00";
    expect(buildEventIcs(badRange)).toBeNull();
  });

  it("paginates multi-page PDFs cleanly and reports updated QR fallback wording", async () => {
    const doc = cloneSample("tool-library-swap");
    doc.allowMultiPage = true;
    doc.items = Array.from({ length: 18 }, (_, i) => ({
      id: `mp-${i + 1}`,
      heading: `Session ${i + 1}: Community Station`,
      meta: `Room ${i + 1}`,
      body: "Hands-on accessible neighborhood repair and resource clinic with step-free seating.",
      tags: ["Free", "Accessible"]
    }));
    const bytes = await buildPrintPdfFlyer(doc);
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBeGreaterThanOrEqual(2);

    const checks = runWcagAudit({ ...doc, qrForeground: "#aaaaaa" });
    const qrCheck = checks.find((c) => c.id === "qr-readiness");
    expect(qrCheck?.passed).toBe(false);
    expect(qrCheck?.detail).toContain("preview and export fall back to #000000");
  });
});
