// @module: accessflyer.features.export.icsExport
// @purpose: Generates RFC 5545 .ics calendar invitations for event flyers with proper escaping and CRLF line folding.
// @depends-on: core/sanitizer, core/types
// @exports: isValidEventDateRange, escapeIcsText, foldIcsLine, buildEventIcs

import { sanitizeHttpUrl, slugify } from "../../core/sanitizer";
import type { FlyerDocument } from "../../core/types";

const LOCAL_ISO_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

function toIcsDateTime(raw: string): string | null {
  const trimmed = raw.trim();
  const match = LOCAL_ISO_RE.exec(trimmed);
  if (!match) {
    return null;
  }
  const [, y, m, d, hh, mm] = match;
  const month = Number(m);
  const day = Number(d);
  const hour = Number(hh);
  const minute = Number(mm);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) {
    return null;
  }
  return `${y}${m}${d}T${hh}${mm}00`;
}

export function isValidEventDateRange(startIso: string, endIso: string): boolean {
  const start = toIcsDateTime(startIso);
  const end = toIcsDateTime(endIso);
  if (!start || !end) {
    return false;
  }
  return end > start;
}

export function escapeIcsText(raw: string): string {
  return raw
    .replaceAll("\\", "\\\\")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,")
    .replace(/\r?\n/g, "\\n");
}

export function foldIcsLine(line: string, limit = 75): string {
  if (line.length <= limit) {
    return line;
  }
  const parts: string[] = [line.slice(0, limit)];
  let pos = limit;
  while (pos < line.length) {
    parts.push(` ${line.slice(pos, pos + limit - 1)}`);
    pos += limit - 1;
  }
  return parts.join("\r\n");
}

function buildDescription(doc: FlyerDocument): string {
  const sections: string[] = [];
  if (doc.subtitle.trim()) {
    sections.push(doc.subtitle.trim());
  }
  if (doc.costLabel.trim()) {
    sections.push(`Cost: ${doc.costLabel.trim()}`);
  }
  if (doc.accessNoteCustom.trim()) {
    sections.push(`Accessibility: ${doc.accessNoteCustom.trim()}`);
  }
  if (doc.footerContact.trim()) {
    sections.push(doc.footerContact.trim());
  }
  const safeQr = sanitizeHttpUrl(doc.qrUrl);
  if (safeQr) {
    sections.push(`Accessible flyer: ${safeQr}`);
  }
  return sections.join("\n");
}

export function buildEventIcs(doc: FlyerDocument): string | null {
  const dtStart = toIcsDateTime(doc.eventStartIso);
  const dtEnd = toIcsDateTime(doc.eventEndIso);
  if (!dtStart || !dtEnd || dtEnd <= dtStart) {
    return null;
  }
  const title = doc.title.trim() || "Community Event";
  const uid = `${slugify(title)}-${dtStart}@commonscraft.org`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//CommonsCraft Software//AccessFlyer 0.3.0//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${dtStart}Z`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(title)}`
  ];
  if (doc.location.trim()) {
    lines.push(`LOCATION:${escapeIcsText(doc.location.trim())}`);
  }
  const description = buildDescription(doc);
  if (description) {
    lines.push(`DESCRIPTION:${escapeIcsText(description)}`);
  }
  const safeQr = sanitizeHttpUrl(doc.qrUrl);
  if (safeQr) {
    lines.push(`URL:${safeQr}`);
  }
  lines.push("END:VEVENT", "END:VCALENDAR");
  return `${lines.map((line) => foldIcsLine(line)).join("\r\n")}\r\n`;
}
