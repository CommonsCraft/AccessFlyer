// @module: accessflyer.core.sanitizer
// @purpose: Output escaping, strict URL/image validation, slugging, and WinAnsi PDF text normalization.
// @depends-on: none
// @exports: escapeHtml, sanitizeHttpUrl, sanitizeImageDataUrl, toWinAnsiSafe, slugify

const MAX_IMAGE_DATA_URL_BYTES = 2_800_000;
const ALLOWED_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;

const WIN_ANSI_MAP: Record<string, string> = {
  "\u2018": "'",
  "\u2019": "'",
  "\u201c": '"',
  "\u201d": '"',
  "\u2013": "-",
  "\u2014": "--",
  "\u2026": "...",
  "\u2022": "*",
  "\u00a0": " ",
  "\u2192": "->",
  "\u2190": "<-",
  "\u2713": "[ok]",
  "\u2714": "[ok]",
  "\u2265": ">=",
  "\u2264": "<=",
  "\u00b7": "|"
};

export function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function sanitizeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 512) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    if (!parsed.hostname || parsed.username || parsed.password) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function sanitizeImageDataUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_IMAGE_DATA_URL_BYTES) {
    return null;
  }
  return ALLOWED_IMAGE_RE.test(trimmed) ? trimmed : null;
}

export function toWinAnsiSafe(raw: string): string {
  let mapped = "";
  for (const ch of raw) {
    const replacement = WIN_ANSI_MAP[ch];
    if (replacement !== undefined) {
      mapped += replacement;
      continue;
    }
    const code = ch.charCodeAt(0);
    if (code === 0x09 || code === 0x0a || (code >= 0x20 && code <= 0x7e)) {
      mapped += ch;
    } else if (code >= 0xa1 && code <= 0xff) {
      mapped += ch;
    } else if (code !== 0x0d) {
      mapped += " ";
    }
  }
  return mapped;
}

export function slugify(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "accessflyer-document";
}
