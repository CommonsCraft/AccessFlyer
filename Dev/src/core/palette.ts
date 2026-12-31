// @module: accessflyer.core.palette
// @purpose: Accessible flyer themes and exact WCAG 2.1 luminance and contrast ratio calculations.
// @depends-on: core/types
// @exports: THEME_PRESETS, isValidHexColor, parseHexRgb, relativeLuminance, contrastRatio, pickReadableInk, resolveThemeColors, resolveSafeQrForeground, SafeQrForegroundResult

import type { ThemeColors, ThemeId } from "./types";

const HEX_RE = /^#([0-9a-f]{6})$/i;

export const THEME_PRESETS: Record<ThemeId, ThemeColors> = {
  "warm-paper": {
    id: "warm-paper",
    label: "Warm Paper (High Legibility Light)",
    pageBg: "#f9f6f0",
    surfaceBg: "#ffffff",
    ink: "#1a1f24",
    muted: "#44505c",
    accent: "#1d4ed8",
    accentInk: "#ffffff",
    border: "#c8c2b7",
    badgeBg: "#edf2ff",
    badgeInk: "#163b9e"
  },
  "ink-night": {
    id: "ink-night",
    label: "Ink Night (Dark High-Contrast)",
    pageBg: "#0b1020",
    surfaceBg: "#131b31",
    ink: "#f8fafc",
    muted: "#cbd5e1",
    accent: "#7dd3fc",
    accentInk: "#081224",
    border: "#3b4c70",
    badgeBg: "#1c2a48",
    badgeInk: "#e0f2fe"
  },
  "print-crisp": {
    id: "print-crisp",
    label: "Print Crisp (Monochrome Ink-Saver)",
    pageBg: "#ffffff",
    surfaceBg: "#ffffff",
    ink: "#000000",
    muted: "#2d3339",
    accent: "#111827",
    accentInk: "#ffffff",
    border: "#111827",
    badgeBg: "#eef0f3",
    badgeInk: "#000000"
  }
};

export function isValidHexColor(hex: string): boolean {
  return HEX_RE.test(hex.trim());
}

export function parseHexRgb(hex: string): [number, number, number] {
  const trimmed = hex.trim();
  const match = HEX_RE.exec(trimmed);
  if (!match || !match[1]) {
    return [0, 0, 0];
  }
  const value = Number.parseInt(match[1], 16);
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

function channelToLinear(channel: number): number {
  const s = channel / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHexRgb(hex);
  return 0.2126 * channelToLinear(r) + 0.7152 * channelToLinear(g) + 0.0722 * channelToLinear(b);
}

export function contrastRatio(foregroundHex: string, backgroundHex: string): number {
  const l1 = relativeLuminance(foregroundHex);
  const l2 = relativeLuminance(backgroundHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function pickReadableInk(backgroundHex: string): string {
  const onDark = contrastRatio("#ffffff", backgroundHex);
  const onLight = contrastRatio("#081224", backgroundHex);
  return onDark >= onLight ? "#ffffff" : "#081224";
}

export interface SafeQrForegroundResult {
  hex: string;
  valid: boolean;
  contrast: number;
  usedFallback: boolean;
}

export function resolveSafeQrForeground(rawHex: string): SafeQrForegroundResult {
  const candidate = rawHex.trim();
  if (!candidate) {
    return { hex: "#000000", valid: true, contrast: 21, usedFallback: false };
  }
  if (!isValidHexColor(candidate)) {
    return { hex: "#000000", valid: false, contrast: 0, usedFallback: true };
  }
  const ratio = contrastRatio(candidate, "#ffffff");
  if (ratio < 7.0) {
    return { hex: "#000000", valid: true, contrast: ratio, usedFallback: true };
  }
  return { hex: candidate, valid: true, contrast: ratio, usedFallback: false };
}

export function resolveThemeColors(themeId: ThemeId, customAccent: string): ThemeColors {
  const base = THEME_PRESETS[themeId];
  const candidate = customAccent.trim();
  if (!candidate || !isValidHexColor(candidate)) {
    return { ...base };
  }
  const readableAccentInk = pickReadableInk(candidate);
  const isLightSurface = relativeLuminance(base.surfaceBg) > 0.5;
  const badgeBg = isLightSurface
    ? contrastRatio(candidate, "#f1f5f9") >= 4.5
      ? "#f1f5f9"
      : base.badgeBg
    : base.badgeBg;
  const badgeInk = contrastRatio(candidate, badgeBg) >= 4.5 ? candidate : base.ink;
  return {
    ...base,
    accent: candidate,
    accentInk: readableAccentInk,
    badgeBg,
    badgeInk
  };
}
