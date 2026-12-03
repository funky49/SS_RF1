/**
 * Headless Chrome: fake mic → GRAPH tab → each new viz mode → screenshots.
 * Usage: node scripts/viz-screenshots.mjs [outDir]
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..", "www");
const outDir = path.resolve(process.argv[2] || path.join(__dirname, "..", "docs", "screenshots", "graph-extras"));
const PORT = 4177;

const MODES = ["xy", "bandscope", "vectors", "particles", "ascii", "fft"];

const MIME = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
};

function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
      let rel = decodeURIComponent(url.pathname);
      if (rel === "/") rel = "/index.html";
      const file = path.join(root, rel);
      if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404);
        res.end("not found");
        return;
      }
      const ext = path.extname(file);
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(PORT, "127.0.0.1", () => resolve(server));
  });
}

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  const server = await serve();
  const chrome =
    process.env.CHROME_PATH ||
    ["/usr/bin/google-chrome-stable", "/usr/bin/google-chrome", "/usr/local/bin/google-chrome"].find((p) =>
      fs.existsSync(p)
    );
  if (!chrome) throw new Error("Chrome not found");

  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: "new",
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
      "--autoplay-policy=no-user-gesture-required",
      `--window-size=412,915`,
    ],
    defaultViewport: { width: 412, height: 915, deviceScaleFactor: 2 },
  });

  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
  });

  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: "networkidle0", timeout: 30000 });

  // Feed a rich tone into the fake mic path: after Enable mic, inject an oscillator
  // into the live AudioContext so FFT/time views have energy (fake device alone is quiet).
  await page.evaluate(async () => {
    document.querySelector('[data-tab="graph"]')?.click();
    const btn = document.getElementById("btn-mic");
    btn?.click();
    await new Promise((r) => setTimeout(r, 800));
  });

  // Wait for mic / engine
  await page.waitForFunction(() => window.SoundSeer?.engine?.active, { timeout: 15000 }).catch(() => {});

  await page.evaluate(async () => {
    const eng = window.SoundSeer?.engine;
    if (!eng?.ctx || !eng.source) return;
    // Layer oscillators so bands and scopes have content on the fake mic.
    const ctx = eng.ctx;
    const merge = ctx.createGain();
    merge.gain.value = 0.35;
    merge.connect(eng.analyser);
    if (eng.specAnalyser) merge.connect(eng.specAnalyser);
    for (const [f, g] of [
      [55, 0.5],
      [110, 0.35],
      [440, 0.4],
      [1200, 0.25],
      [3500, 0.2],
      [8000, 0.15],
    ]) {
      const o = ctx.createOscillator();
      const gain = ctx.createGain();
      o.frequency.value = f;
      gain.gain.value = g;
      o.connect(gain);
      gain.connect(merge);
      o.start();
    }
  });

  await new Promise((r) => setTimeout(r, 600));

  for (const mode of MODES) {
    await page.evaluate((m) => {
      const sel = document.getElementById("viz-select");
      sel.value = m;
      sel.dispatchEvent(new Event("change", { bubbles: true }));
      if (m === "fft") {
        const host = window.SoundSeer.viz;
        host.setExtras({ ghostTrail: 0.55 });
      }
    }, mode);
    await new Promise((r) => setTimeout(r, 700));
    const file = path.join(outDir, `${mode}.png`);
    const canvas = await page.$("#viz-canvas");
    if (canvas) await canvas.screenshot({ path: file });
    else await page.screenshot({ path: file });
    console.log("wrote", file);
  }

  await browser.close();
  server.close();

  if (errors.length) {
    console.error("Console / page errors:");
    for (const e of errors) console.error(" -", e);
    process.exitCode = 1;
  } else {
    console.log("OK: no console errors; screenshots in", outDir);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
