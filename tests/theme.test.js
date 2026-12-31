import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_THEME,
  THEME_1960S,
  THEME_1970S,
  THEME_1980S,
  getTheme,
  isTheme,
  onThemeChange,
  resetThemeForTests,
  setTheme,
} from "../www/js/theme.js";
import { parseRgb, readThemeColors, rgbCsv } from "../src/utils/themeColors.ts";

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
  resetThemeForTests();
});

test("isTheme accepts only the three era ids", () => {
  assert.equal(isTheme(THEME_1960S), true);
  assert.equal(isTheme(THEME_1970S), true);
  assert.equal(isTheme(THEME_1980S), true);
  assert.equal(isTheme("1990s"), false);
  assert.equal(isTheme(""), false);
  assert.equal(isTheme(null), false);
});

test("missing or invalid stored value falls back to 1980s", () => {
  assert.equal(getTheme(), DEFAULT_THEME);
  assert.equal(DEFAULT_THEME, THEME_1980S);
  globalThis.localStorage.setItem("soundseer.theme.v1", "vintage");
  resetThemeForTests();
  assert.equal(getTheme(), THEME_1980S);
});

test("stored choice persists under soundseer.theme.v1", () => {
  setTheme(THEME_1960S);
  assert.equal(globalThis.localStorage.getItem("soundseer.theme.v1"), THEME_1960S);
  resetThemeForTests();
  assert.equal(getTheme(), THEME_1960S);
  setTheme(THEME_1970S);
  resetThemeForTests();
  assert.equal(getTheme(), THEME_1970S);
});

test("invalid setTheme calls are ignored", () => {
  setTheme(THEME_1970S);
  setTheme("modern");
  assert.equal(getTheme(), THEME_1970S);
});

test("subscribers fire on change only", () => {
  setTheme(THEME_1980S);
  const seen = [];
  const off = onThemeChange((theme) => seen.push(theme));
  setTheme(THEME_1980S);
  setTheme(THEME_1960S);
  off();
  setTheme(THEME_1970S);
  assert.deepEqual(seen, [THEME_1960S]);
});

test("parseRgb reads hex and rgb theme tokens", () => {
  assert.deepEqual(parseRgb("#1a2024"), [26, 32, 36]);
  assert.deepEqual(parseRgb("rgb(42, 157, 143)"), [42, 157, 143]);
  assert.equal(rgbCsv("#39ff14"), "57, 255, 20");
});

test("semantic canvas colors stay fixed without a document", () => {
  const colors = readThemeColors();
  assert.equal(colors.warn, "#e8a54b");
  assert.equal(colors.danger, "#e26d5a");
  assert.equal(colors.peak, "#e26d5a");
  assert.equal(colors.peakFft, "#e8a54b");
});
