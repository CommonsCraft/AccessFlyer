// @module: accessflyer.core.types
// @purpose: Core domain types for AccessFlyer documents, layouts, accessibility checks, themes, and QR matrices.
// @depends-on: none
// @exports: FlyerMode, PaperSize, MarginPreset, LayoutPreset, ThemeId, AccessibilityOptionKey, FlyerItem, FlyerDocument, ThemeColors, WcagCheck, QrMatrix, LAYOUT_LABELS

export type FlyerMode = "event" | "menu" | "notice";
export type PaperSize = "letter" | "a4";
export type MarginPreset = "standard" | "generous" | "wide";
export type LayoutPreset = "full-sheet" | "half-sheet-2up" | "tear-off-tabs";
export type ThemeId = "warm-paper" | "ink-night" | "print-crisp";

export type AccessibilityOptionKey =
  | "stepFree"
  | "asl"
  | "captions"
  | "largePrint"
  | "accessibleRestroom"
  | "quietSpace"
  | "allergenInfo"
  | "bilingual"
  | "freeAdmission"
  | "noIdRequired";

export interface FlyerItem {
  id: string;
  heading: string;
  meta: string;
  body: string;
  tags: string[];
}

export interface FlyerDocument {
  title: string;
  subtitle: string;
  organization: string;
  mode: FlyerMode;
  dateLabel: string;
  eventStartIso: string;
  eventEndIso: string;
  location: string;
  costLabel: string;
  qrUrl: string;
  qrLabel: string;
  paperSize: PaperSize;
  marginPreset: MarginPreset;
  layoutPreset: LayoutPreset;
  allowMultiPage: boolean;
  tearOffText: string;
  tearOffCount: number;
  qrForeground: string;
  themeId: ThemeId;
  customAccent: string;
  heroImageDataUrl: string;
  heroImageAlt: string;
  accessOptions: AccessibilityOptionKey[];
  accessNoteCustom: string;
  footerContact: string;
  items: FlyerItem[];
}

export interface ThemeColors {
  id: ThemeId;
  label: string;
  pageBg: string;
  surfaceBg: string;
  ink: string;
  muted: string;
  accent: string;
  accentInk: string;
  border: string;
  badgeBg: string;
  badgeInk: string;
}

export interface WcagCheck {
  id: string;
  label: string;
  criterion: string;
  passed: boolean;
  detail: string;
}

export interface QrMatrix {
  size: number;
  version: number;
  data: boolean[];
}

export const ACCESSIBILITY_LABELS: Record<AccessibilityOptionKey, string> = {
  stepFree: "Step-free entrance",
  asl: "ASL interpreter provided",
  captions: "Live captions (CART)",
  largePrint: "Large-print copies available",
  accessibleRestroom: "Accessible restroom on site",
  quietSpace: "Low-sensory quiet room",
  allergenInfo: "Allergen notes listed",
  bilingual: "Bilingual volunteers available",
  freeAdmission: "Free to attend",
  noIdRequired: "No ID required"
};

export const LAYOUT_LABELS: Record<LayoutPreset, string> = {
  "full-sheet": "Full Sheet (1-up)",
  "half-sheet-2up": "Half Sheet (2-up Cut Line)",
  "tear-off-tabs": "Full Sheet + Tear-Off Tabs"
};

export const MARGIN_INCHES: Record<MarginPreset, number> = {
  standard: 0.5,
  generous: 0.75,
  wide: 1.0
};

export const PAPER_POINTS: Record<PaperSize, { width: number; height: number; cssSize: string }> = {
  letter: { width: 612, height: 792, cssSize: "letter" },
  a4: { width: 595.28, height: 841.89, cssSize: "A4" }
};
