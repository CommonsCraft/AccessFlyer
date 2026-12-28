# AccessFlyer — Design Notes

- **Native Controls First:** Uses standard HTML `<select>`, `<input>`, `<textarea>`, `<fieldset>`, and `<button>` elements (`0` custom comboboxes/listboxes).
- **Dual Output Symmetry:** Mobile HTML uses semantic landmarks (`<header>`, `<main>`, `<section>`, `<footer>`), skip link, `forced-colors`, `prefers-reduced-motion`, and `@page` print margins. Vector PDF mirrors the same margin presets, metadata block, accessibility notes, and 4-module quiet-zone QR code.
- **Focus Safety:** Item field edits update preview and audit panels without rebuilding the item editor DOM.
