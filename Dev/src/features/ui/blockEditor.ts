// @module: accessflyer.features.ui.blockEditor
// @purpose: Renders editable flyer item cards while preserving input focus during in-place edits.
// @depends-on: core/types, core/sanitizer
// @exports: renderItemEditorCards, bindItemEditorEvents, ItemEditorCallbacks

import { escapeHtml } from "../../core/sanitizer";
import type { FlyerItem } from "../../core/types";

export interface ItemEditorCallbacks {
  onFieldChange: (
    index: number,
    field: "heading" | "meta" | "body" | "tags",
    value: string
  ) => void;
  onMove: (index: number, delta: -1 | 1) => void;
  onRemove: (index: number) => void;
}

export function renderItemEditorCards(container: HTMLElement, items: FlyerItem[]): void {
  if (items.length === 0) {
    container.innerHTML = `<p class="muted">No items yet. Use "Add Item" to start listing schedule blocks, menu items, or notices.</p>`;
    return;
  }

  container.innerHTML = items
    .map((item, idx) => {
      const upDisabled = idx === 0 ? " disabled" : "";
      const downDisabled = idx === items.length - 1 ? " disabled" : "";
      return `
<article class="item-card" data-item-index="${idx}">
  <div class="item-card-bar">
    <strong>Item ${idx + 1}</strong>
    <div class="item-card-actions">
      <button type="button" class="chip-btn" data-move-index="${idx}" data-move-delta="-1" aria-label="Move item ${idx + 1} up"${upDisabled}>Move Up</button>
      <button type="button" class="chip-btn" data-move-index="${idx}" data-move-delta="1" aria-label="Move item ${idx + 1} down"${downDisabled}>Move Down</button>
      <button type="button" class="chip-btn chip-danger" data-remove-index="${idx}" aria-label="Remove item ${idx + 1}">Remove</button>
    </div>
  </div>
  <div class="item-fields">
    <label class="field-label">Heading
      <input type="text" data-item-index="${idx}" data-item-field="heading" value="${escapeHtml(item.heading)}" />
    </label>
    <label class="field-label">Time / Price / Short tag
      <input type="text" data-item-index="${idx}" data-item-field="meta" value="${escapeHtml(item.meta)}" />
    </label>
    <label class="field-label field-span-2">Description
      <textarea rows="2" data-item-index="${idx}" data-item-field="body">${escapeHtml(item.body)}</textarea>
    </label>
    <label class="field-label field-span-2">Badges (comma-separated, e.g. Vegan, ASL, Free)
      <input type="text" data-item-index="${idx}" data-item-field="tags" value="${escapeHtml(item.tags.join(", "))}" />
    </label>
  </div>
</article>`;
    })
    .join("");
}

export function bindItemEditorEvents(container: HTMLElement, callbacks: ItemEditorCallbacks): void {
  container.addEventListener("input", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) {
      return;
    }
    const idxStr = target.dataset["itemIndex"];
    const field = target.dataset["itemField"];
    if (idxStr === undefined || !field) {
      return;
    }
    const idx = Number.parseInt(idxStr, 10);
    if (Number.isNaN(idx)) {
      return;
    }
    if (field === "heading" || field === "meta" || field === "body" || field === "tags") {
      callbacks.onFieldChange(idx, field, target.value);
    }
  });

  container.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) {
      return;
    }
    const moveBtn = target.closest<HTMLButtonElement>("button[data-move-index]");
    if (moveBtn && !moveBtn.disabled) {
      const idx = Number.parseInt(moveBtn.dataset["moveIndex"] ?? "", 10);
      const delta = Number.parseInt(moveBtn.dataset["moveDelta"] ?? "", 10);
      if (!Number.isNaN(idx) && (delta === -1 || delta === 1)) {
        callbacks.onMove(idx, delta);
      }
      return;
    }
    const removeBtn = target.closest<HTMLButtonElement>("button[data-remove-index]");
    if (removeBtn) {
      const idx = Number.parseInt(removeBtn.dataset["removeIndex"] ?? "", 10);
      if (!Number.isNaN(idx)) {
        callbacks.onRemove(idx);
      }
    }
  });
}
