// @module: accessflyer.features.ui.appUi
// @purpose: Connects AccessFlyer DOM controls, live preview, WCAG preflight, autosave, and local exports.
// @depends-on: core/palette, core/samples, core/sanitizer, core/storage, core/types, features/audit/wcagAudit, features/preview/flyerPreview, features/ui/*
// @exports: mountAccessFlyerApp

import { isValidHexColor, THEME_PRESETS } from "../../core/palette";
import { cloneSample } from "../../core/samples";
import { escapeHtml } from "../../core/sanitizer";
import { loadSavedDocument, parseFlyerJson, saveDocument } from "../../core/storage";
import type {
  AccessibilityOptionKey,
  FlyerDocument,
  FlyerMode,
  LayoutPreset,
  MarginPreset,
  PaperSize,
  ThemeId
} from "../../core/types";
import { runWcagAudit } from "../audit/wcagAudit";
import { isValidEventDateRange } from "../export/icsExport";
import { renderFlyerPreview } from "../preview/flyerPreview";
import { createDebouncedAnnouncer } from "./announcer";
import { bindItemEditorEvents, renderItemEditorCards } from "./blockEditor";
import {
  exportHtmlFile,
  exportIcsFile,
  exportJsonFile,
  exportPdfFile,
  exportQrSvgFile
} from "./exportActions";
import { buildAppShellHtml } from "./shellTemplate";

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing required element #${id}`);
  }
  return el as T;
}

export function mountAccessFlyerApp(root: HTMLElement): void {
  root.innerHTML = buildAppShellHtml();
  let doc: FlyerDocument = loadSavedDocument();

  const announcer = createDebouncedAnnouncer(() => document.getElementById("status-banner"), 260);
  const previewEl = byId<HTMLElement>("flyer-preview");
  const wcagListEl = byId<HTMLUListElement>("wcag-list");
  const wcagSummaryEl = byId<HTMLElement>("wcag-summary");
  const itemsListEl = byId<HTMLElement>("items-list");

  const selectSample = byId<HTMLSelectElement>("select-sample");
  const selectMode = byId<HTMLSelectElement>("select-mode");
  const selectPaper = byId<HTMLSelectElement>("select-paper");
  const selectMargin = byId<HTMLSelectElement>("select-margin");
  const selectLayout = byId<HTMLSelectElement>("select-layout");
  const selectTheme = byId<HTMLSelectElement>("select-theme");
  const inputAccent = byId<HTMLInputElement>("input-accent");
  const inputAccentPicker = byId<HTMLInputElement>("input-accent-picker");
  const inputQrFg = byId<HTMLInputElement>("input-qr-fg");
  const inputQrFgPicker = byId<HTMLInputElement>("input-qr-fg-picker");
  const checkMultiPage = byId<HTMLInputElement>("check-multipage");
  const btnExportIcs = byId<HTMLButtonElement>("btn-export-ics");
  const tearOffControls = byId<HTMLFieldSetElement>("tearoff-controls");
  const selectTearOffCount = byId<HTMLSelectElement>("select-tearoff-count");
  const inputTearOffText = byId<HTMLInputElement>("input-tearoff-text");

  const inputTitle = byId<HTMLInputElement>("input-title");
  const inputSubtitle = byId<HTMLInputElement>("input-subtitle");
  const inputOrg = byId<HTMLInputElement>("input-org");
  const inputDate = byId<HTMLInputElement>("input-date");
  const inputEventStart = byId<HTMLInputElement>("input-event-start");
  const inputEventEnd = byId<HTMLInputElement>("input-event-end");
  const inputLocation = byId<HTMLInputElement>("input-location");
  const inputCost = byId<HTMLInputElement>("input-cost");
  const inputContact = byId<HTMLInputElement>("input-contact");
  const inputQrUrl = byId<HTMLInputElement>("input-qr-url");
  const inputQrLabel = byId<HTMLInputElement>("input-qr-label");
  const inputHeroAlt = byId<HTMLInputElement>("input-hero-alt");
  const inputAccessCustom = byId<HTMLTextAreaElement>("input-access-custom");
  const inputHeroImage = byId<HTMLInputElement>("input-hero-image");
  const btnClearImage = byId<HTMLButtonElement>("btn-clear-image");
  const inputImportJson = byId<HTMLInputElement>("input-import-json");

  const syncFormFields = (): void => {
    selectMode.value = doc.mode;
    selectPaper.value = doc.paperSize;
    selectMargin.value = doc.marginPreset;
    selectLayout.value = doc.layoutPreset;
    selectTheme.value = doc.themeId;
    inputAccent.value = doc.customAccent;
    inputAccentPicker.value = isValidHexColor(doc.customAccent)
      ? doc.customAccent
      : THEME_PRESETS[doc.themeId].accent;
    inputQrFg.value = doc.qrForeground;
    inputQrFgPicker.value = isValidHexColor(doc.qrForeground) ? doc.qrForeground : "#000000";
    checkMultiPage.checked = doc.allowMultiPage;
    tearOffControls.hidden = doc.layoutPreset !== "tear-off-tabs";
    selectTearOffCount.value = String(doc.tearOffCount);
    inputTearOffText.value = doc.tearOffText;
    inputTitle.value = doc.title;
    inputSubtitle.value = doc.subtitle;
    inputOrg.value = doc.organization;
    inputDate.value = doc.dateLabel;
    inputEventStart.value = doc.eventStartIso;
    inputEventEnd.value = doc.eventEndIso;
    btnExportIcs.disabled = !isValidEventDateRange(doc.eventStartIso, doc.eventEndIso);
    inputLocation.value = doc.location;
    inputCost.value = doc.costLabel;
    inputContact.value = doc.footerContact;
    inputQrUrl.value = doc.qrUrl;
    inputQrLabel.value = doc.qrLabel;
    inputHeroAlt.value = doc.heroImageAlt;
    btnClearImage.disabled = !doc.heroImageDataUrl.trim();
    inputAccessCustom.value = doc.accessNoteCustom;
    for (const box of root.querySelectorAll<HTMLInputElement>("input[data-access-opt]")) {
      const key = box.dataset["accessOpt"] as AccessibilityOptionKey | undefined;
      box.checked = Boolean(key && doc.accessOptions.includes(key));
    }
  };

  const renderOutputs = (): void => {
    previewEl.innerHTML = renderFlyerPreview(doc);
    const checks = runWcagAudit(doc);
    const passed = checks.filter((c) => c.passed).length;
    wcagSummaryEl.textContent = `${passed} of ${checks.length} checks passing.`;
    wcagListEl.innerHTML = checks
      .map(
        (c) => `
          <li class="wcag-item${c.passed ? "" : " wcag-fail"}">
            <div class="wcag-head">
              <span class="wcag-badge">${c.passed ? "PASS" : "CHECK"}</span>
              <strong>${escapeHtml(c.label)}</strong>
              <span class="wcag-crit">(${escapeHtml(c.criterion)})</span>
            </div>
            <p class="wcag-detail">${escapeHtml(c.detail)}</p>
          </li>`
      )
      .join("");
  };

  const commitChange = (message: string, rebuildItems = false, immediate = false): void => {
    saveDocument(doc);
    if (rebuildItems) {
      renderItemEditorCards(itemsListEl, doc.items);
    }
    renderOutputs();
    if (immediate) {
      announcer.announceImmediate(message);
    } else {
      announcer.announceDebounced(message);
    }
  };

  syncFormFields();
  renderItemEditorCards(itemsListEl, doc.items);
  renderOutputs();

  byId<HTMLButtonElement>("btn-load-sample").addEventListener("click", () => {
    doc = cloneSample(selectSample.value);
    syncFormFields();
    commitChange(`Loaded starter template: ${doc.title}.`, true, true);
  });

  selectMode.addEventListener("change", () => {
    doc.mode = selectMode.value as FlyerMode;
    commitChange(`Switched flyer type to ${doc.mode}.`, false, true);
  });
  selectPaper.addEventListener("change", () => {
    doc.paperSize = selectPaper.value as PaperSize;
    commitChange(
      `Paper size set to ${doc.paperSize === "letter" ? "US Letter" : "A4"}.`,
      false,
      true
    );
  });
  selectMargin.addEventListener("change", () => {
    doc.marginPreset = selectMargin.value as MarginPreset;
    commitChange(`Print margin preset set to ${doc.marginPreset}.`, false, true);
  });

  selectLayout.addEventListener("change", () => {
    doc.layoutPreset = selectLayout.value as LayoutPreset;
    tearOffControls.hidden = doc.layoutPreset !== "tear-off-tabs";
    commitChange(`Print layout set to ${doc.layoutPreset}.`, false, true);
  });

  selectTearOffCount.addEventListener("change", () => {
    doc.tearOffCount = Number(selectTearOffCount.value) || 6;
    commitChange(`Tear-off tab count set to ${doc.tearOffCount}.`, false, true);
  });

  inputTearOffText.addEventListener("input", () => {
    doc.tearOffText = inputTearOffText.value;
    commitChange("Updated tear-off pull-tab text.");
  });

  inputQrFg.addEventListener("input", () => {
    doc.qrForeground = inputQrFg.value.trim();
    if (isValidHexColor(doc.qrForeground)) {
      inputQrFgPicker.value = doc.qrForeground;
    }
    commitChange("Updated QR foreground color and scan contrast check.");
  });

  inputQrFgPicker.addEventListener("input", () => {
    doc.qrForeground = inputQrFgPicker.value;
    inputQrFg.value = doc.qrForeground;
    commitChange("Updated QR foreground color and scan contrast check.");
  });

  checkMultiPage.addEventListener("change", () => {
    doc.allowMultiPage = checkMultiPage.checked;
    commitChange(
      doc.allowMultiPage
        ? "Enabled multi-page PDF overflow."
        : "Switched back to single-sheet PDF.",
      false,
      true
    );
  });

  const syncEventDates = (): void => {
    doc.eventStartIso = inputEventStart.value.trim();
    doc.eventEndIso = inputEventEnd.value.trim();
    btnExportIcs.disabled = !isValidEventDateRange(doc.eventStartIso, doc.eventEndIso);
    commitChange("Updated calendar .ics date range.");
  };
  inputEventStart.addEventListener("input", syncEventDates);
  inputEventEnd.addEventListener("input", syncEventDates);

  selectTheme.addEventListener("change", () => {
    const themeId = selectTheme.value as ThemeId;
    doc.themeId = themeId;
    doc.customAccent = THEME_PRESETS[themeId].accent;
    inputAccent.value = doc.customAccent;
    inputAccentPicker.value = doc.customAccent;
    commitChange(`Switched theme to ${THEME_PRESETS[themeId].label}.`, false, true);
  });

  inputAccent.addEventListener("input", () => {
    doc.customAccent = inputAccent.value.trim();
    if (isValidHexColor(doc.customAccent)) {
      inputAccentPicker.value = doc.customAccent;
    }
    commitChange("Updated accent color and contrast audit.");
  });
  inputAccentPicker.addEventListener("input", () => {
    doc.customAccent = inputAccentPicker.value;
    inputAccent.value = doc.customAccent;
    commitChange("Updated accent color and contrast audit.");
  });

  const textBindings: Array<[HTMLInputElement | HTMLTextAreaElement, keyof FlyerDocument]> = [
    [inputTitle, "title"],
    [inputSubtitle, "subtitle"],
    [inputOrg, "organization"],
    [inputDate, "dateLabel"],
    [inputLocation, "location"],
    [inputCost, "costLabel"],
    [inputContact, "footerContact"],
    [inputQrUrl, "qrUrl"],
    [inputQrLabel, "qrLabel"],
    [inputHeroAlt, "heroImageAlt"],
    [inputAccessCustom, "accessNoteCustom"]
  ];
  for (const [el, key] of textBindings) {
    el.addEventListener("input", () => {
      (doc as unknown as Record<string, unknown>)[key] = el.value;
      commitChange("Preview and accessibility checks updated.");
    });
  }

  for (const box of root.querySelectorAll<HTMLInputElement>("input[data-access-opt]")) {
    box.addEventListener("change", () => {
      const key = box.dataset["accessOpt"] as AccessibilityOptionKey | undefined;
      if (!key) return;
      const set = new Set(doc.accessOptions);
      if (box.checked) {
        set.add(key);
      } else {
        set.delete(key);
      }
      doc.accessOptions = Array.from(set);
      commitChange("Updated accessibility notes.", false, true);
    });
  }

  bindItemEditorEvents(itemsListEl, {
    onFieldChange(index, field, value) {
      const item = doc.items[index];
      if (!item) return;
      if (field === "tags") {
        item.tags = value
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 6);
      } else {
        item[field] = value;
      }
      commitChange(`Updated item ${index + 1}.`, false, false);
    },
    onMove(index, delta) {
      const target = index + delta;
      if (target < 0 || target >= doc.items.length) return;
      const moved = doc.items.splice(index, 1)[0];
      if (!moved) return;
      doc.items.splice(target, 0, moved);
      commitChange(`Moved item ${index + 1} to position ${target + 1}.`, true, true);
    },
    onRemove(index) {
      doc.items.splice(index, 1);
      commitChange(`Removed item ${index + 1}.`, true, true);
    }
  });

  byId<HTMLButtonElement>("btn-add-item").addEventListener("click", () => {
    doc.items.push({
      id: `item-${Date.now()}`,
      heading: "New schedule or menu item",
      meta: "",
      body: "",
      tags: []
    });
    commitChange(`Added item ${doc.items.length}.`, true, true);
  });

  byId<HTMLButtonElement>("btn-upload-image").addEventListener("click", () => {
    inputHeroImage.click();
  });
  btnClearImage.addEventListener("click", () => {
    doc.heroImageDataUrl = "";
    doc.heroImageAlt = "";
    inputHeroAlt.value = "";
    btnClearImage.disabled = true;
    commitChange("Removed hero image.", false, true);
  });
  inputHeroImage.addEventListener("change", () => {
    const file = inputHeroImage.files?.[0];
    if (!file) return;
    if (file.size > 2_000_000) {
      announcer.announceImmediate("Image exceeds 2 MB limit. Choose a smaller PNG or JPEG.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        doc.heroImageDataUrl = reader.result;
        btnClearImage.disabled = false;
        commitChange(
          "Attached hero image locally. Remember to add descriptive alt text.",
          false,
          true
        );
      }
    };
    reader.readAsDataURL(file);
  });

  byId<HTMLButtonElement>("btn-export-html").addEventListener("click", () => {
    const name = exportHtmlFile(doc);
    announcer.announceImmediate(`Exported mobile WCAG HTML flyer: ${name}.`);
  });
  byId<HTMLButtonElement>("btn-export-pdf").addEventListener("click", () => {
    void exportPdfFile(doc)
      .then((name) => announcer.announceImmediate(`Exported print-ready QR PDF: ${name}.`))
      .catch((err) => announcer.announceImmediate(`PDF export failed: ${String(err)}`));
  });
  btnExportIcs.addEventListener("click", () => {
    const name = exportIcsFile(doc);
    announcer.announceImmediate(
      name
        ? `Exported calendar invite: ${name}.`
        : "Set valid start and end event dates before exporting .ics."
    );
  });
  byId<HTMLButtonElement>("btn-export-qr").addEventListener("click", () => {
    const name = exportQrSvgFile(doc);
    announcer.announceImmediate(
      name
        ? `Exported standalone QR SVG: ${name}.`
        : "Add a valid https:// or http:// QR link first."
    );
  });
  byId<HTMLButtonElement>("btn-export-json").addEventListener("click", () => {
    const name = exportJsonFile(doc);
    announcer.announceImmediate(`Saved flyer backup JSON: ${name}.`);
  });
  byId<HTMLButtonElement>("btn-import-json").addEventListener("click", () => {
    inputImportJson.click();
  });
  inputImportJson.addEventListener("change", () => {
    const file = inputImportJson.files?.[0];
    if (!file) return;
    void file
      .text()
      .then((raw) => {
        doc = parseFlyerJson(raw);
        syncFormFields();
        commitChange(`Loaded flyer JSON: ${doc.title}.`, true, true);
      })
      .catch((err) => announcer.announceImmediate(`Could not import JSON: ${String(err)}`));
  });
}
