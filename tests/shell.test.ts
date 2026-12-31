import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const vite = readFileSync(new URL("../vite.config.ts", import.meta.url), "utf8");
const capacitor = readFileSync(new URL("../capacitor.config.json", import.meta.url), "utf8");
const pages = readFileSync(new URL("../.github/workflows/pages.yml", import.meta.url), "utf8");
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

test("Vite entry boot script allow-lists theme and language", () => {
  assert.match(root, /soundseer\.theme\.v1/);
  assert.match(root, /soundseer\.lang\.v1/);
  assert.match(root, /saved === "1960s" \|\| saved === "1970s" \|\| saved === "1980s"/);
  assert.match(root, /savedLang === "en" \|\| savedLang === "fr" \|\| savedLang === "es" \|\| savedLang === "tlh"/);
  assert.doesNotMatch(root, /soundseer\.settings\.v1/);
  assert.doesNotMatch(root, /soundseer\.units\.v1/);
  assert.doesNotMatch(root, /cdn\.|googleapis|gstatic|unpkg|jsdelivr/i);
  assert.match(root, /src="\/src\/main\.tsx"/);
  assert.doesNotMatch(root, /url=www\//);
  assert.doesNotMatch(root, /location\.replace\("www\/"/);
});

test("cutover ships the Vite dist build", () => {
  assert.match(vite, /base:\s*["']\.\/["']/);
  assert.doesNotMatch(vite, /shell\.html/);
  assert.equal(JSON.parse(capacitor).webDir, "dist");
  assert.equal(JSON.parse(capacitor).appId, "com.funky49.soundseer");
  assert.equal(JSON.parse(capacitor).appName, "SpectraSeer");
  assert.equal(JSON.parse(capacitor).server.androidScheme, "https");
  assert.equal(pkg.scripts.start, "vite");
  assert.equal(pkg.scripts.preview, "vite preview");
  assert.match(pkg.scripts["cap:sync"], /npm run build/);
  assert.match(pages, /npm run build/);
  assert.match(pages, /path: dist/);
  assert.match(pages, /> dist\/build-info\.json/);
  assert.doesNotMatch(pages, /path: www/);
  assert.doesNotMatch(pages, /www\/build-info\.json/);
});
