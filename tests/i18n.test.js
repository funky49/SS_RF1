import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { t } from "../www/js/i18n.js";
import { resetLangForTests, setLang } from "../www/js/lang.js";
import en from "../www/js/locales/en.js";
import fr from "../www/js/locales/fr.js";
import es from "../www/js/locales/es.js";
import tlh from "../www/js/locales/tlh.js";

const catalogs = { en, fr, es, tlh };

function placeholders(text) {
  return [...String(text).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
}

test("every catalog has the same keys as English", () => {
  const keys = Object.keys(en).sort();
  for (const [lang, table] of Object.entries(catalogs)) {
    assert.deepEqual(Object.keys(table).sort(), keys, lang);
  }
});

test("catalog strings are non-empty and keep the same placeholders", () => {
  for (const key of Object.keys(en)) {
    const want = placeholders(en[key]);
    for (const [lang, table] of Object.entries(catalogs)) {
      assert.equal(typeof table[key], "string", `${lang} ${key}`);
      assert.ok(table[key].length > 0, `${lang} ${key} empty`);
      assert.deepEqual(placeholders(table[key]), want, `${lang} ${key} placeholders`);
    }
  }
});

test("t falls back to English for a missing key", () => {
  resetLangForTests();
  setLang("fr");
  assert.equal(t("mic.enable"), fr["mic.enable"]);
  assert.equal(t("not.a.real.key"), "not.a.real.key");
  resetLangForTests();
  setLang("en");
});

test("ETC... tab label and Toylab grouping", () => {
  const html = readFileSync(new URL("../www/index.html", import.meta.url), "utf8");
  assert.match(html, /data-tab="toys"[^>]*data-i18n="nav.tools"[^>]*>ETC\.\.\.</);
  assert.equal(en["nav.tools"], "ETC...");
  assert.equal(fr["nav.tools"], "ETC...");
  assert.equal(es["nav.tools"], "ETC...");
  assert.equal(tlh["nav.tools"], "ETC...");
  const labels = [...html.matchAll(/class="settings-label"[^>]*data-i18n="(settings\.[^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(labels, ["settings.units", "settings.language", "settings.theme", "settings.build"]);
  const nav = html.slice(html.indexOf('class="toys-nav"'), html.indexOf('class="toy-panels"'));
  const toolsAt = nav.indexOf('data-i18n="tools.title"');
  const toylabAt = nav.indexOf('data-i18n="tools.toylab"');
  assert.ok(toolsAt >= 0 && toylabAt > toolsAt);
  const tools = [...nav.slice(toolsAt, toylabAt).matchAll(/data-tool="([^"]+)"/g)].map((m) => m[1]);
  const toylab = [...nav.slice(toylabAt).matchAll(/data-tool="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(tools, ["info", "sounds", "flashbang", "room", "rpm", "dose", "pitch"]);
  assert.deepEqual(toylab, ["mosquito", "aircraft", "leak", "bpm", "periodicity"]);
});

test("zoom presets show local icon labels in every locale", () => {
  const html = readFileSync(new URL("../www/index.html", import.meta.url), "utf8");
  assert.match(html, /data-zoom="20-80"/);
  assert.match(html, /data-zoom="60-2800"/);
  assert.match(html, /60–2800 Hz/);
  assert.doesNotMatch(html, /80-3000|80–3000|60-2500|60–2500/);
  assert.match(html, /href="#zoom-icon-speaker"/);
  assert.match(html, /href="#zoom-icon-lips"/);
  assert.match(html, /href="#zoom-icon-ear"/);
  assert.match(html, /href="#zoom-icon-cat"/);
  assert.doesNotMatch(html, /https?:\/\/[^"']+\.(svg|png|woff)/);
  const keys = ["zoom.bass", "zoom.voice", "zoom.hearing", "zoom.cat"];
  const want = {
    en: ["Bass", "Human Voice", "Human Hearing", "Cat Hearing"],
    fr: ["Grave", "Voix humaine", "Audition humaine", "Audition du chat"],
    es: ["Grave", "Voz humana", "Audición humana", "Audición del gato"],
    tlh: ["wab bIng", "Human ghogh", "Human Qoy", "vIghro' Qoy"],
  };
  for (const [lang, labels] of Object.entries(want)) {
    keys.forEach((key, i) => assert.equal(catalogs[lang][key], labels[i], `${lang} ${key}`));
  }
});

test("Voice Types button and labels exist in every locale", () => {
  const html = readFileSync(new URL("../www/index.html", import.meta.url), "utf8");
  assert.match(html, /id="btn-graph-peak-reset"[\s\S]*id="btn-voice-types"[^>]*data-i18n="graph.voiceTypes"/);
  const keys = ["graph.voiceTypes", "voice.bass", "voice.baritone", "voice.tenor", "voice.alto", "voice.mezzo", "voice.soprano"];
  const want = {
    en: ["Voice Types", "Bass", "Baritone", "Tenor", "Alto", "Mezzo-soprano", "Soprano"],
    fr: ["Types de voix", "Basse", "Baryton", "Ténor", "Alto", "Mezzo-soprano", "Soprano"],
    es: ["Tipos de voz", "Bajo", "Barítono", "Tenor", "Alto", "Mezzosoprano", "Soprano"],
    tlh: ["ghogh mutmey", "Bass", "Baritone", "Tenor", "Alto", "Mezzo-soprano", "Soprano"],
  };
  for (const [lang, labels] of Object.entries(want)) {
    keys.forEach((key, i) => assert.equal(catalogs[lang][key], labels[i], `${lang} ${key}`));
  }
});

test("index.html data-i18n keys exist in English", () => {
  const html = readFileSync(new URL("../www/index.html", import.meta.url), "utf8");
  const keys = new Set();
  for (const m of html.matchAll(/data-i18n(?:-html)?="([^"]+)"/g)) keys.add(m[1]);
  for (const m of html.matchAll(/data-i18n-attr="([^"]+)"/g)) {
    for (const part of m[1].split(",")) {
      const key = part.split(":")[1]?.trim();
      if (key) keys.add(key);
    }
  }
  for (const key of keys) {
    assert.ok(en[key], `missing catalog key ${key}`);
  }
});
