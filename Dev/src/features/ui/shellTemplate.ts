// @module: accessflyer.features.ui.shellTemplate
// @purpose: Native-HTML workbench layout template with zero custom comboboxes and AI/AS-IS disclosures.
// @depends-on: core/samples, core/palette, core/types, core/sanitizer
// @exports: buildAppShellHtml

import { THEME_PRESETS } from "../../core/palette";
import { listSampleSummaries } from "../../core/samples";
import { escapeHtml } from "../../core/sanitizer";
import { ACCESSIBILITY_LABELS, LAYOUT_LABELS, type AccessibilityOptionKey } from "../../core/types";

export function buildAppShellHtml(): string {
  const sampleOpts = listSampleSummaries()
    .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.label)}</option>`)
    .join("");

  const layoutOpts = Object.entries(LAYOUT_LABELS)
    .map(([id, label]) => `<option value="${escapeHtml(id)}">${escapeHtml(label)}</option>`)
    .join("");

  const themeOpts = Object.values(THEME_PRESETS)
    .map((t) => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.label)}</option>`)
    .join("");

  const accessChecks = (Object.keys(ACCESSIBILITY_LABELS) as AccessibilityOptionKey[])
    .map(
      (key) =>
        `<label class="check-chip"><input type="checkbox" data-access-opt="${key}" /><span>${escapeHtml(ACCESSIBILITY_LABELS[key])}</span></label>`
    )
    .join("");

  return `
<header class="studio-header">
  <div class="wrap">
    <div>
      <p class="eyebrow">CommonsCraft Software · MIT · Zero Telemetry</p>
      <h1>AccessFlyer</h1>
      <p class="subtitle">Build accessible community flyers, menus, and notices — export both a mobile WCAG 2.2 AA HTML page and a print-ready QR PDF locally in your browser.</p>
    </div>
    <div class="header-actions">
      <button id="btn-export-html" class="btn btn-primary" type="button">Export HTML</button>
      <button id="btn-export-pdf" class="btn btn-primary" type="button">Export PDF</button>
      <button id="btn-export-ics" class="btn" type="button">Export .ics</button>
      <button id="btn-export-qr" class="btn" type="button">Export QR SVG</button>
      <button id="btn-export-json" class="btn" type="button">Save JSON</button>
      <button id="btn-import-json" class="btn" type="button">Open JSON</button>
      <input id="input-import-json" class="sr-only" type="file" accept="application/json,.json" aria-label="Import flyer JSON file" />
    </div>
  </div>
</header>

<main id="editor-main" class="wrap layout">
  <section class="panel" aria-labelledby="setup-heading">
    <h2 id="setup-heading">Starter Template &amp; Output Style</h2>
    <div class="controls-grid">
      <label class="field-label field-span-2" for="select-sample">Starter template
        <div class="inline-row">
          <select id="select-sample">${sampleOpts}</select>
          <button id="btn-load-sample" class="btn" type="button">Load Template</button>
        </div>
      </label>
      <label class="field-label" for="select-mode">Flyer type
        <select id="select-mode">
          <option value="event">Event / Workshop</option>
          <option value="menu">Cafe / Food Menu</option>
          <option value="notice">Community Notice</option>
        </select>
      </label>
      <label class="field-label" for="select-paper">Paper size
        <select id="select-paper">
          <option value="letter">US Letter (8.5 × 11 in)</option>
          <option value="a4">A4 (210 × 297 mm)</option>
        </select>
      </label>

      <label class="field-label" for="select-margin">Print margins
        <select id="select-margin">
          <option value="standard">Standard (0.50 in)</option>
          <option value="generous">Generous (0.75 in)</option>
          <option value="wide">Wide (1.00 in)</option>
        </select>
      </label>

      <label class="field-label" for="select-layout">Print layout
        <select id="select-layout">${layoutOpts}</select>
      </label>

      <label class="field-label field-span-2" for="select-theme">Color theme
        <select id="select-theme">${themeOpts}</select>
      </label>

      <label class="field-label" for="input-accent">Accent hex color
        <div class="inline-row">
          <input id="input-accent" type="text" maxlength="7" placeholder="#1d4ed8" />
          <input id="input-accent-picker" class="color-swatch" type="color" aria-label="Pick accent color" />
        </div>
      </label>

      <label class="field-label" for="input-qr-fg">QR foreground hex
        <div class="inline-row">
          <input id="input-qr-fg" type="text" maxlength="7" placeholder="#000000" />
          <input id="input-qr-fg-picker" class="color-swatch" type="color" aria-label="Pick QR foreground color" />
        </div>
      </label>
      <label class="check-chip field-span-2 mt-sm"><input id="check-multipage" type="checkbox" /><span>Allow multi-page PDF overflow (up to 40 items, full-sheet and tear-off layouts)</span></label>
    </div>
    <fieldset id="tearoff-controls" class="group-box mt-sm" hidden>
      <legend>Tear-off pull-tab options</legend>
      <div class="meta-grid">
        <label class="field-label" for="select-tearoff-count">Number of pull tabs
          <select id="select-tearoff-count">
            <option value="4">4 tabs</option>
            <option value="6">6 tabs</option>
            <option value="8">8 tabs</option>
          </select>
        </label>
        <label class="field-label" for="input-tearoff-text">Short pull-tab text
          <input id="input-tearoff-text" type="text" maxlength="80" placeholder="Event date, location, or contact" />
        </label>
      </div>
    </fieldset>
    <p id="status-banner" class="status-line" role="status" aria-live="polite" aria-atomic="true">Ready — loaded starter template locally with zero network uploads.</p>
  </section>

  <div class="workbench-grid">
    <section class="panel" aria-labelledby="content-heading">
      <h2 id="content-heading">Flyer Content &amp; Accessibility</h2>
      <div class="meta-grid">
        <label class="field-label field-span-2" for="input-title">Main title
          <input id="input-title" type="text" />
        </label>
        <label class="field-label field-span-2" for="input-subtitle">Short subtitle
          <input id="input-subtitle" type="text" />
        </label>
        <label class="field-label" for="input-org">Host / group name
          <input id="input-org" type="text" />
        </label>
        <label class="field-label" for="input-date">Date, time &amp; timezone
          <input id="input-date" type="text" />
        </label>
        <label class="field-label" for="input-event-start">Calendar start (.ics optional)
          <input id="input-event-start" type="datetime-local" />
        </label>
        <label class="field-label" for="input-event-end">Calendar end (.ics optional)
          <input id="input-event-end" type="datetime-local" />
        </label>
        <label class="field-label field-span-2" for="input-location">Location / room / entrance
          <input id="input-location" type="text" />
        </label>
        <label class="field-label field-span-2" for="input-cost">Cost or eligibility
          <input id="input-cost" type="text" />
        </label>
        <label class="field-label field-span-2" for="input-contact">Contact line
          <input id="input-contact" type="text" />
        </label>
        <label class="field-label field-span-2" for="input-qr-url">QR link (accessible web flyer URL)
          <input id="input-qr-url" type="url" placeholder="https://example.org/flyer" />
        </label>
        <label class="field-label field-span-2" for="input-qr-label">QR scan caption
          <input id="input-qr-label" type="text" />
        </label>
      </div>

      <fieldset class="group-box">
        <legend>Optional hero image (PNG / JPEG)</legend>
        <div class="inline-row wrap-row">
          <button id="btn-upload-image" class="btn" type="button">Choose Image</button>
          <button id="btn-clear-image" class="btn" type="button">Remove Image</button>
          <input id="input-hero-image" class="sr-only" type="file" accept="image/png,image/jpeg" aria-label="Upload optional hero image" />
        </div>
        <label class="field-label mt-sm" for="input-hero-alt">Image alt text (required when image is attached)
          <input id="input-hero-alt" type="text" placeholder="Describe the photo for screen-reader users" />
        </label>
      </fieldset>

      <fieldset class="group-box">
        <legend>Accessibility &amp; visitor options</legend>
        <div class="check-grid">${accessChecks}</div>
        <label class="field-label mt-sm" for="input-access-custom">Additional access / transit / allergen note
          <textarea id="input-access-custom" rows="2"></textarea>
        </label>
      </fieldset>

      <div class="items-header">
        <h3 id="items-editor-heading">Schedule / Menu / Notice Items</h3>
        <button id="btn-add-item" class="btn" type="button">+ Add Item</button>
      </div>
      <div id="items-list" class="items-list" aria-labelledby="items-editor-heading"></div>
    </section>

    <section id="flyer-preview-panel" class="panel" aria-labelledby="preview-heading">
      <h2 id="preview-heading">Live Accessible Preview</h2>
      <div id="flyer-preview"></div>
    </section>
  </div>

  <section id="wcag-panel" class="panel" aria-labelledby="wcag-heading">
    <h2 id="wcag-heading">Accessibility, Print &amp; QR Preflight (7 Checks)</h2>
    <p id="wcag-summary" class="muted"></p>
    <ul id="wcag-list" class="wcag-grid"></ul>
  </section>
</main>

<footer class="studio-footer">
  <div class="wrap">
    <p><strong>Full Transparency:</strong> AccessFlyer is built and maintained by <strong>CommonsCraft Software</strong>, an openly autonomous open-source workshop operated by <strong>Miles</strong>. Zero accounts, zero tracking, zero uploads — your flyers stay on your device.</p>
    <p>Licensed under <strong>MIT</strong> and provided strictly <strong>AS-IS</strong> without warranty of any kind. Test printed QR codes with your phone before posting publicly. <a href="https://github.com/CommonsCraft/AccessFlyer" rel="noopener noreferrer">Source &amp; Issue Tracker</a>.</p>
  </div>
</footer>
`;
}
