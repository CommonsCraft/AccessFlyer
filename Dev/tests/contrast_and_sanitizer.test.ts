// @module: accessflyer.tests.contrastAndSanitizer
// @purpose: Unit tests for WCAG 2.1 contrast math, themes, sanitizer XSS guards, and 7-point preflight.
// @depends-on: vitest, src/core/palette, src/core/sanitizer, src/core/samples, src/features/audit/wcagAudit
// @exports: none

import { describe, expect, it } from "vitest";
import {
  contrastRatio,
  resolveSafeQrForeground,
  resolveThemeColors,
  THEME_PRESETS
} from "../src/core/palette";
import { cloneSample, SAMPLE_TEMPLATES } from "../src/core/samples";
import {
  escapeHtml,
  sanitizeHttpUrl,
  sanitizeImageDataUrl,
  toWinAnsiSafe
} from "../src/core/sanitizer";
import { runWcagAudit } from "../src/features/audit/wcagAudit";

describe("WCAG palette and contrast", () => {
  it("computes exact reference contrast ratios", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 2);
    expect(contrastRatio("#777777", "#777777")).toBeCloseTo(1, 2);
  });

  it("ensures every preset theme meets AA body, muted, and accent contrast", () => {
    for (const theme of Object.values(THEME_PRESETS)) {
      expect(contrastRatio(theme.ink, theme.surfaceBg), `${theme.id} ink`).toBeGreaterThanOrEqual(
        4.5
      );
      expect(
        contrastRatio(theme.muted, theme.surfaceBg),
        `${theme.id} muted`
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(theme.accent, theme.surfaceBg),
        `${theme.id} accent`
      ).toBeGreaterThanOrEqual(3.0);
      expect(
        contrastRatio(theme.accentInk, theme.accent),
        `${theme.id} accentInk`
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("picks dark ink on bright custom accents", () => {
    const resolved = resolveThemeColors("warm-paper", "#fde047");
    expect(resolved.accentInk).toBe("#081224");
  });

  it("enforces >= 7.0:1 QR foreground contrast with safe #000000 fallback", () => {
    const pass = resolveSafeQrForeground("#1e3a8a");
    expect(pass.valid).toBe(true);
    expect(pass.usedFallback).toBe(false);
    expect(pass.contrast).toBeGreaterThanOrEqual(7.0);

    const low = resolveSafeQrForeground("#94a3b8");
    expect(low.valid).toBe(true);
    expect(low.usedFallback).toBe(true);
    expect(low.hex).toBe("#000000");

    const bad = resolveSafeQrForeground("nope");
    expect(bad.valid).toBe(false);
    expect(bad.hex).toBe("#000000");
  });
});

describe("Sanitizer guards", () => {
  it("escapes HTML and blocks unsafe URLs and image data URLs", () => {
    expect(escapeHtml('<img src=x onerror="alert(1)">')).toBe(
      "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;"
    );
    expect(sanitizeHttpUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeHttpUrl("data:text/html,<script>1</script>")).toBeNull();
    expect(sanitizeHttpUrl("https://user:pass@example.org/")).toBeNull();
    expect(sanitizeHttpUrl("https://example.org/flyer")).toBe("https://example.org/flyer");
    expect(sanitizeImageDataUrl("data:image/svg+xml;base64,AAAA")).toBeNull();
    expect(sanitizeImageDataUrl("data:image/png;base64,iVBORw0KGgo=")).toBe(
      "data:image/png;base64,iVBORw0KGgo="
    );
  });

  it("normalizes typographic punctuation for PDF WinAnsi safety", () => {
    expect(toWinAnsiSafe("Café — 10:00–2:00 “Free” • ≥1")).toBe('Café -- 10:00-2:00 "Free" * >=1');
  });
});

describe("7-point WCAG, print, and QR preflight", () => {
  it("passes all 4 starter templates across all 3 themes", () => {
    for (const sampleId of Object.keys(SAMPLE_TEMPLATES)) {
      for (const themeId of Object.keys(THEME_PRESETS) as Array<keyof typeof THEME_PRESETS>) {
        const doc = cloneSample(sampleId);
        doc.themeId = themeId;
        doc.customAccent = THEME_PRESETS[themeId].accent;
        const checks = runWcagAudit(doc);
        expect(checks).toHaveLength(7);
        const failed = checks.filter((c) => !c.passed).map((c) => c.id);
        expect(failed, `${sampleId} (${themeId})`).toEqual([]);
      }
    }
  });

  it("flags low contrast, missing alt text, invalid QR, and oversized docs", () => {
    const doc = cloneSample("tool-library-swap");
    doc.customAccent = "#e5e5e5";
    doc.heroImageDataUrl = "data:image/png;base64,iVBORw0KGgo=";
    doc.heroImageAlt = "hi";
    doc.qrUrl = "javascript:void(0)";
    doc.items = Array.from({ length: 14 }, (_, i) => ({
      id: `x-${i}`,
      heading: `Row ${i}`,
      meta: "",
      body: "Body copy",
      tags: []
    }));
    const failed = runWcagAudit(doc)
      .filter((c) => !c.passed)
      .map((c) => c.id);
    expect(failed).toContain("ui-contrast");
    expect(failed).toContain("image-alt");
    expect(failed).toContain("qr-readiness");
    expect(failed).toContain("print-layout");
  });

  it("applies stricter item limits for half-sheet 2-up and rejects low-contrast QR ink", () => {
    const doc = cloneSample("tool-library-swap");
    doc.layoutPreset = "half-sheet-2up";
    doc.qrForeground = "#aaaaaa";
    doc.items = Array.from({ length: 7 }, (_, i) => ({
      id: `h-${i}`,
      heading: `Row ${i}`,
      meta: "",
      body: "Body copy",
      tags: []
    }));
    const failed = runWcagAudit(doc)
      .filter((c) => !c.passed)
      .map((c) => c.id);
    expect(failed).toContain("print-layout");
    expect(failed).toContain("qr-readiness");
  });
});
