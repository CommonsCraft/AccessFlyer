// @module: accessflyer.tests.e2e.recordDemo
// @purpose: Records a crisp 16:9 AccessFlyer v0.2.0 demo reel showing multi-layout PDFs, tear-off tabs, and QR scan contrast guard.
// @depends-on: playwright-core, node:child_process, node:fs, node:http, node:path
// @exports: none

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEV_ROOT = path.resolve(HERE, "../..");
const DIST_DIR = path.join(DEV_ROOT, "dist");
const OUT_DIR = path.join(DEV_ROOT, "docs", "tests");
const FRAMES_DIR = path.join(OUT_DIR, "demo_frames");
const MP4_OUT = path.join(OUT_DIR, "accessflyer_v0_2_0_demo.mp4");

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
    "/usr/bin/chromium"
  ].filter(Boolean);
  for (const c of candidates) {
    if (c && fs.existsSync(c)) return c;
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
    res.writeHead(200, {
      "Content-Type": MIME_MAP[path.extname(target)] || "application/octet-stream"
    });
    fs.createReadStream(target).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve({ server, port: server.address().port }));
  });
}

async function scrollPreviewAndShowQr(page) {
  await page.evaluate(() => {
    document
      .getElementById("flyer-preview-panel")
      ?.scrollIntoView({ block: "start", behavior: "instant" });
    const inner = document.getElementById("flyer-preview");
    if (inner) inner.scrollTop = inner.scrollHeight;
  });
}

async function main() {
  fs.rmSync(FRAMES_DIR, { recursive: true, force: true });
  fs.mkdirSync(FRAMES_DIR, { recursive: true });
  const { server, port } = await startStaticServer(DIST_DIR);
  const browser = await chromium.launch({
    executablePath: findChromePath(),
    headless: false,
    args: ["--no-first-run", "--disable-gpu"]
  });

  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 810 } });
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "networkidle" });
    await page.waitForSelector("h1");
    await page.waitForTimeout(250);

    const framePaths = [];
    const snap = async (name) => {
      const target = path.join(FRAMES_DIR, `${name}.png`);
      await page.screenshot({ path: target });
      framePaths.push(target);
    };

    // Shot 1: Top workbench overview (Tool Library template)
    await snap("01_event_top");

    // Shot 2: Half-sheet 2-up layout preview showing cut line & QR
    await page.selectOption("#select-layout", "half-sheet-2up");
    await page.waitForTimeout(200);
    await scrollPreviewAndShowQr(page);
    await page.waitForTimeout(200);
    await snap("02_half_sheet_2up_qr");

    // Shot 3: Tear-off tabs layout preview showing 6 perforated pull tabs & QR
    await page.selectOption("#select-sample", "corner-cafe-menu");
    await page.click("#btn-load-sample");
    await page.selectOption("#select-layout", "tear-off-tabs");
    await page.waitForTimeout(200);
    await scrollPreviewAndShowQr(page);
    await page.waitForTimeout(200);
    await snap("03_tear_off_tabs_6up");

    // Shot 4: Dark high-contrast Library Town Hall with navy QR foreground (#1e3a8a, 7/7 PASS)
    await page.selectOption("#select-sample", "library-town-hall");
    await page.click("#btn-load-sample");
    await page.fill("#input-qr-fg", "#1e3a8a");
    await page.waitForTimeout(200);
    await page.evaluate(() => {
      document.getElementById("wcag-panel")?.scrollIntoView({ block: "end", behavior: "instant" });
    });
    await page.waitForTimeout(200);
    await snap("04_dark_townhall_navy_qr_pass");

    // Shot 5: Low-contrast QR foreground (#aaaaaa) triggering scan-safety CHECK warning + safe #000000 fallback
    await page.fill("#input-qr-fg", "#aaaaaa");
    await page.waitForTimeout(200);
    await page.evaluate(() => {
      document.getElementById("wcag-panel")?.scrollIntoView({ block: "end", behavior: "instant" });
    });
    await page.waitForTimeout(200);
    await snap("05_low_contrast_qr_fallback");

    const concatList = path.join(FRAMES_DIR, "concat.txt");
    const lines = framePaths.map((fp) => `file '${fp}'\nduration 2.2`).join("\n");
    fs.writeFileSync(concatList, `${lines}\nfile '${framePaths[framePaths.length - 1]}'\n`, "utf8");

    const ff = spawnSync(
      "ffmpeg",
      [
        "-y",
        "-f",
        "concat",
        "-safe",
        "0",
        "-i",
        concatList,
        "-vf",
        "scale=1280:720:flags=lanczos,fps=24,format=yuv420p",
        "-c:v",
        "libopenh264",
        "-g",
        "12",
        "-b:v",
        "1800k",
        "-movflags",
        "+faststart",
        MP4_OUT
      ],
      { stdio: "inherit" }
    );
    if (ff.status !== 0) {
      throw new Error(`ffmpeg failed with status ${ff.status}`);
    }
    const stat = fs.statSync(MP4_OUT);
    console.log(
      JSON.stringify({ ok: true, mp4: MP4_OUT, bytes: stat.size, frames: framePaths.length })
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
