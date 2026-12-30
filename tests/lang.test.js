import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_LANG,
  LANG_EN,
  LANG_ES,
  LANG_FR,
  LANG_TLH,
  getLang,
  isLang,
  onLangChange,
  resetLangForTests,
  setLang,
} from "../www/js/lang.js";

function fakeStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    data,
  };
}

beforeEach(() => {
  globalThis.localStorage = fakeStorage();
  resetLangForTests();
});

test("isLang accepts only en, fr, es, tlh", () => {
  assert.equal(isLang(LANG_EN), true);
  assert.equal(isLang(LANG_FR), true);
  assert.equal(isLang(LANG_ES), true);
  assert.equal(isLang(LANG_TLH), true);
  assert.equal(isLang("de"), false);
  assert.equal(isLang(""), false);
  assert.equal(isLang(null), false);
});

test("missing or invalid stored value falls back to en", () => {
  assert.equal(getLang(), DEFAULT_LANG);
  assert.equal(DEFAULT_LANG, LANG_EN);
  globalThis.localStorage.setItem("soundseer.lang.v1", "de");
  resetLangForTests();
  assert.equal(getLang(), LANG_EN);
});

test("default stays en even when navigator.language is fr-FR", () => {
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: { language: "fr-FR" },
  });
  resetLangForTests();
  assert.equal(getLang(), LANG_EN);
});

test("stored choice persists under soundseer.lang.v1", () => {
  setLang(LANG_FR);
  assert.equal(globalThis.localStorage.getItem("soundseer.lang.v1"), LANG_FR);
  resetLangForTests();
  assert.equal(getLang(), LANG_FR);
  setLang(LANG_TLH);
  resetLangForTests();
  assert.equal(getLang(), LANG_TLH);
});

test("invalid setLang calls are ignored", () => {
  setLang(LANG_ES);
  setLang("klingon");
  assert.equal(getLang(), LANG_ES);
});

test("subscribers fire on change only", () => {
  setLang(LANG_EN);
  const seen = [];
  const off = onLangChange((lang) => seen.push(lang));
  setLang(LANG_EN);
  setLang(LANG_FR);
  off();
  setLang(LANG_ES);
  assert.deepEqual(seen, [LANG_FR]);
});
