// @module: accessflyer.tests.e2e.browserQa
// @purpose: Visible Chrome Stage 2 E2E QA against built AccessFlyer v0.3.0 bundle on 127.0.0.1.
// @depends-on: playwright-core, node:fs, node:http, node:path
// @exports: none

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEV_ROOT = path.resolve(HERE, "../..");
const DIST_DIR = path.join(DEV_ROOT, "dist");
const ARTIFACT_DIR = path.join(DEV_ROOT, "docs", "tests");

const MIME_MAP = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml"
};

function findChromePath() {
  const candidates = [
    process.env["CHROME_PATH"],
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) return candidate;
  }
  throw new Error("No Chrome/Chromium executable found.");
}

function startStaticServer(rootDir) {
  const server = http.createServer((req, res) => {
    const reqPath = (req.url || "/").split("?")[0] || "/";
    const relPath = reqPath === "/" ? "index.html" : reqPath.replace(/^\/+/, "");
    const target = path.resolve(rootDir, relPath);
    if (!target.startsWith(path.resolve(rootDir)) || !fs.existsSync(target)) {
      res.writeHead(404);
      res.end("Not Found");
      return;
    }
    const ext = path.extname(target);
    res.writeHead(200, { "Content-Type": MIME_MAP[ext] || "application/octet-stream" });
    fs.createReadStream(target).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve({ server, port: server.address().port }));
  });
}

async function main() {
  if (!fs.existsSync(path.join(DIST_DIR, "index.html"))) {
    throw new Error("Missing Dev/dist/index.html — run vite build first.");
  }
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  const { server, port } = await startStaticServer(DIST_DIR);
  const browser = await chromium.launch({
    executablePath: findChromePath(),
    headless: false,
    args: ["--no-first-run", "--disable-gpu"]
  });

  const consoleErrors = [];
  const pageErrors = [];
  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 860 },
      acceptDownloads: true
    });
    const page = await context.newPage();
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(String(err)));

    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "networkidle" });
    await page.waitForSelector("h1");
    if ((await page.textContent("h1")) !== "AccessFlyer") {
      throw new Error("Unexpected AccessFlyer H1.");
    }

    const pwaStatus = await page.evaluate(async () => {
      const m = await fetch("./manifest.webmanifest");
      const s = await fetch("./sw.js");
      return { manifestOk: m.ok, swOk: s.ok };
    });
    if (!pwaStatus.manifestOk || !pwaStatus.swOk) {
      throw new Error(`PWA assets missing: ${JSON.stringify(pwaStatus)}`);
    }

    const customComboCount = await page.evaluate(
      () => document.querySelectorAll('[role="combobox"], [role="listbox"]').length
    );
    if (customComboCount !== 0) {
      throw new Error(`Expected 0 custom comboboxes, got ${customComboCount}`);
    }

    const samples = [
      "tool-library-swap",
      "corner-cafe-menu",
      "free-produce-pantry",
      "library-town-hall"
    ];
    for (const sampleId of samples) {
      await page.selectOption("#select-sample", sampleId);
      await page.click("#btn-load-sample");
      await page.waitForTimeout(80);
      for (const themeId of ["warm-paper", "ink-night", "print-crisp"]) {
        await page.selectOption("#select-theme", themeId);
        await page.waitForTimeout(60);
        const failCount = await page.locator("#wcag-list .wcag-fail").count();
        if (failCount !== 0) {
          throw new Error(`Sample ${sampleId} (${themeId}) failed ${failCount} WCAG checks.`);
        }
      }
    }

    await page.selectOption("#select-sample", "tool-library-swap");
    await page.click("#btn-load-sample");
    await page.waitForTimeout(80);

    await page.selectOption("#select-layout", "half-sheet-2up");
    await page.waitForTimeout(80);
    const halfBanner = await page.locator(".pv-cut-banner").count();
    if (halfBanner !== 1) {
      throw new Error("Expected half-sheet 2-up cut banner in live preview.");
    }
    await page.selectOption("#select-layout", "tear-off-tabs");
    await page.waitForTimeout(80);
    const tabCount = await page.locator(".pv-tearoff-tab").count();
    if (tabCount !== 6) {
      throw new Error(`Expected 6 tear-off tabs in preview, got ${tabCount}`);
    }
    await page.fill("#input-qr-fg", "#aaaaaa");
    await page.waitForTimeout(100);
    if ((await page.locator("#wcag-list .wcag-fail").count()) < 1) {
      throw new Error("Expected low-contrast QR foreground #aaaaaa to fail WCAG check.");
    }
    await page.fill("#input-qr-fg", "#1e3a8a");
    await page.waitForTimeout(100);
    if ((await page.locator("#wcag-list .wcag-fail").count()) !== 0) {
      throw new Error("Expected high-contrast QR foreground #1e3a8a to pass.");
    }
    await page.selectOption("#select-layout", "full-sheet");
    await page.fill("#input-qr-fg", "#000000");

    await page.fill("#input-accent", "#e5e5e5");
    await page.waitForTimeout(100);
    if ((await page.locator("#wcag-list .wcag-fail").count()) < 1) {
      throw new Error("Expected low-contrast accent #e5e5e5 to trigger WCAG failure.");
    }
    await page.fill("#input-accent", "#1d4ed8");
    await page.waitForTimeout(100);
    if ((await page.locator("#wcag-list .wcag-fail").count()) !== 0) {
      throw new Error("Expected #1d4ed8 reset to clear WCAG failure.");
    }

    const firstHeading = page.locator('input[data-item-index="0"][data-item-field="heading"]');
    await firstHeading.click();
    await page.keyboard.type("!");
    const stillFocused = await firstHeading.evaluate((el) => document.activeElement === el);
    if (!stillFocused) {
      throw new Error("Typing inside item heading detached input focus.");
    }
    await page.locator('button[data-move-index="1"][data-move-delta="-1"]').click();
    await page.selectOption("#select-paper", "a4");
    await page.waitForTimeout(100);
    const previewMeta = (await page.textContent(".preview-meta")) || "";
    if (!previewMeta.includes("A4")) {
      throw new Error(`Paper switch to A4 did not update preview meta: ${previewMeta}`);
    }

    const [htmlDl] = await Promise.all([
      page.waitForEvent("download"),
      page.click("#btn-export-html")
    ]);
    const htmlPath = path.join(ARTIFACT_DIR, "exported_flyer.html");
    await htmlDl.saveAs(htmlPath);
    const htmlBody = fs.readFileSync(htmlPath, "utf8");
    if (
      !htmlBody.includes('class="af-skip" href="#flyer-content"') ||
      !htmlBody.includes("forced-colors: active") ||
      !htmlBody.includes("autonomously operated by <strong>Miles</strong>") ||
      !htmlBody.includes("AS-IS") ||
      !htmlBody.includes("@page { size: A4;")
    ) {
      throw new Error("Exported HTML missing required accessibility/disclosure/print rules.");
    }

    const [pdfDl] = await Promise.all([
      page.waitForEvent("download"),
      page.click("#btn-export-pdf")
    ]);
    const pdfPath = path.join(ARTIFACT_DIR, "exported_flyer.pdf");
    await pdfDl.saveAs(pdfPath);
    const pdfBuf = fs.readFileSync(pdfPath);
    if (pdfBuf.length < 2000 || pdfBuf.subarray(0, 5).toString("ascii") !== "%PDF-") {
      throw new Error(`Invalid PDF export: ${pdfBuf.length} bytes`);
    }

    const [qrDl] = await Promise.all([page.waitForEvent("download"), page.click("#btn-export-qr")]);
    const qrPath = path.join(ARTIFACT_DIR, "exported_qr.svg");
    await qrDl.saveAs(qrPath);
    const qrBody = fs.readFileSync(qrPath, "utf8");
    if (!qrBody.includes("<svg") || !qrBody.includes("<rect")) {
      throw new Error("Invalid QR SVG export.");
    }

    await page.selectOption("#select-sample", "tool-library-swap");
    await page.click("#btn-load-sample");
    await page.waitForTimeout(80);
    const [icsDl] = await Promise.all([
      page.waitForEvent("download"),
      page.click("#btn-export-ics")
    ]);
    const icsPath = path.join(ARTIFACT_DIR, "exported_event.ics");
    await icsDl.saveAs(icsPath);
    const icsBody = fs.readFileSync(icsPath, "utf8");
    if (!icsBody.includes("BEGIN:VCALENDAR") || !icsBody.includes("DTSTART:20270116T100000")) {
      throw new Error("Invalid .ics export.");
    }

    await page.check("#check-multipage");
    await page.waitForTimeout(60);
    if (!(await page.textContent("#wcag-panel"))?.includes("Multi-page print safety")) {
      throw new Error("Multi-page checkbox did not update print safety preflight label.");
    }
    await page.uncheck("#check-multipage");

    await page.selectOption("#select-sample", "tool-library-swap");
    await page.click("#btn-load-sample");
    await page.waitForTimeout(120);
    const shotPath = path.join(ARTIFACT_DIR, "accessflyer_qa.png");
    await page.screenshot({ path: shotPath, fullPage: true });

    const wcagCount = await page.locator("#wcag-list .wcag-item").count();
    if (wcagCount !== 7) {
      throw new Error(`Expected 7 WCAG checks, got ${wcagCount}`);
    }

    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    if (desktopOverflow) {
      throw new Error("Horizontal overflow detected at 1280x860.");
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(150);
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    if (mobileOverflow) {
      throw new Error("Horizontal overflow detected at 390x844 mobile viewport.");
    }

    if (consoleErrors.length > 0 || pageErrors.length > 0) {
      throw new Error(
        `Browser errors: console=${consoleErrors.join("; ")} page=${pageErrors.join("; ")}`
      );
    }

    console.log(
      JSON.stringify({
        ok: true,
        version: "0.3.0",
        wcagCount,
        pwaStatus,
        pdfBytes: pdfBuf.length,
        shotPath
      })
    );
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
