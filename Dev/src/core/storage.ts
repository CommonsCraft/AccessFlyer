// @module: accessflyer.core.storage
// @purpose: LocalStorage persistence and defensive JSON import/export normalization for flyer documents.
// @depends-on: core/types, core/samples, core/sanitizer
// @exports: STORAGE_KEY, loadSavedDocument, saveDocument, parseFlyerJson, serializeFlyerJson

import { cloneSample } from "./samples";
import { sanitizeImageDataUrl } from "./sanitizer";
import type {
  AccessibilityOptionKey,
  FlyerDocument,
  FlyerItem,
  FlyerMode,
  LayoutPreset,
  MarginPreset,
  PaperSize,
  ThemeId
} from "./types";
import { ACCESSIBILITY_LABELS } from "./types";

export const STORAGE_KEY = "accessflyer.doc.v1";

const VALID_MODES = new Set<FlyerMode>(["event", "menu", "notice"]);
const VALID_PAPERS = new Set<PaperSize>(["letter", "a4"]);
const VALID_MARGINS = new Set<MarginPreset>(["standard", "generous", "wide"]);
const VALID_LAYOUTS = new Set<LayoutPreset>(["full-sheet", "half-sheet-2up", "tear-off-tabs"]);
const VALID_THEMES = new Set<ThemeId>(["warm-paper", "ink-night", "print-crisp"]);
const VALID_ACCESS = new Set<string>(Object.keys(ACCESSIBILITY_LABELS));

function asStr(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function normalizeItem(raw: unknown, idx: number): FlyerItem {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const rawTags = Array.isArray(obj["tags"]) ? obj["tags"] : [];
  const tags = rawTags
    .filter((tag): tag is string => typeof tag === "string")
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, 6);
  return {
    id: asStr(obj["id"], `item-${idx + 1}`),
    heading: asStr(obj["heading"]),
    meta: asStr(obj["meta"]),
    body: asStr(obj["body"]),
    tags
  };
}

export function normalizeFlyerDocument(raw: unknown): FlyerDocument {
  const defaults = cloneSample("tool-library-swap");
  if (!raw || typeof raw !== "object") {
    return defaults;
  }
  const obj = raw as Record<string, unknown>;
  const modeRaw = asStr(obj["mode"], defaults.mode) as FlyerMode;
  const paperRaw = asStr(obj["paperSize"], defaults.paperSize) as PaperSize;
  const marginRaw = asStr(obj["marginPreset"], defaults.marginPreset) as MarginPreset;
  const layoutRaw = asStr(obj["layoutPreset"], defaults.layoutPreset) as LayoutPreset;
  const themeRaw = asStr(obj["themeId"], defaults.themeId) as ThemeId;
  const rawTabCount = Number(obj["tearOffCount"]);
  const tearOffCount = Number.isFinite(rawTabCount)
    ? Math.max(4, Math.min(8, Math.round(rawTabCount)))
    : 6;
  const accessRaw = Array.isArray(obj["accessOptions"]) ? obj["accessOptions"] : [];
  const itemsRaw = Array.isArray(obj["items"]) ? obj["items"] : [];
  const safeImg = sanitizeImageDataUrl(asStr(obj["heroImageDataUrl"])) ?? "";

  return {
    title: asStr(obj["title"], defaults.title),
    subtitle: asStr(obj["subtitle"]),
    organization: asStr(obj["organization"]),
    mode: VALID_MODES.has(modeRaw) ? modeRaw : "event",
    dateLabel: asStr(obj["dateLabel"]),
    eventStartIso: asStr(obj["eventStartIso"]),
    eventEndIso: asStr(obj["eventEndIso"]),
    location: asStr(obj["location"]),
    costLabel: asStr(obj["costLabel"]),
    qrUrl: asStr(obj["qrUrl"]),
    qrLabel: asStr(obj["qrLabel"], "Scan for mobile-readable flyer"),
    paperSize: VALID_PAPERS.has(paperRaw) ? paperRaw : "letter",
    marginPreset: VALID_MARGINS.has(marginRaw) ? marginRaw : "generous",
    layoutPreset: VALID_LAYOUTS.has(layoutRaw) ? layoutRaw : "full-sheet",
    allowMultiPage: Boolean(obj["allowMultiPage"]),
    tearOffText: asStr(obj["tearOffText"]),
    tearOffCount,
    qrForeground: asStr(obj["qrForeground"], "#000000"),
    themeId: VALID_THEMES.has(themeRaw) ? themeRaw : "warm-paper",
    customAccent: asStr(obj["customAccent"], defaults.customAccent),
    heroImageDataUrl: safeImg,
    heroImageAlt: asStr(obj["heroImageAlt"]),
    accessOptions: accessRaw.filter(
      (key): key is AccessibilityOptionKey => typeof key === "string" && VALID_ACCESS.has(key)
    ),
    accessNoteCustom: asStr(obj["accessNoteCustom"]),
    footerContact: asStr(obj["footerContact"]),
    items: itemsRaw.slice(0, 40).map((item, idx) => normalizeItem(item, idx))
  };
}

export function loadSavedDocument(): FlyerDocument {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return cloneSample("tool-library-swap");
    }
    return normalizeFlyerDocument(JSON.parse(raw));
  } catch {
    return cloneSample("tool-library-swap");
  }
}

export function saveDocument(doc: FlyerDocument): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(doc));
  } catch {
    // Ignore storage quota or privacy-mode restrictions gracefully.
  }
}

export function serializeFlyerJson(doc: FlyerDocument): string {
  return `${JSON.stringify(doc, null, 2)}\n`;
}

export function parseFlyerJson(rawJson: string): FlyerDocument {
  const parsed: unknown = JSON.parse(rawJson);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Expected a JSON object representing an AccessFlyer document.");
  }
  return normalizeFlyerDocument(parsed);
}
