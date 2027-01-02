import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { LANG_KEY, SETTINGS_KEY, THEME_KEY, UNITS_KEY } from "../src/config.ts";
import { setPrefsBackend, type PrefsBackend } from "../src/utils/prefs.ts";
import {
  loadSettings,
  migrateLegacyStorage,
  readCached,
  resetStorageForTests,
  saveSettings,
  setLocalStoreForTests,
} from "../src/utils/storage.ts";

function memoryPrefs(): PrefsBackend & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    async get(key) {
      return data.has(key) ? data.get(key)! : null;
    },
    async set(key, value) {
      data.set(key, value);
    },
    async remove(key) {
      data.delete(key);
    },
  };
}

function memoryLocal() {
  const data = new Map<string, string>();
  return {
    data,
    getItem(key: string) {
      return data.has(key) ? data.get(key)! : null;
    },
    setItem(key: string, value: string) {
      data.set(key, String(value));
    },
    removeItem(key: string) {
      data.delete(key);
    },
  };
}

let prefs: ReturnType<typeof memoryPrefs>;
let local: ReturnType<typeof memoryLocal>;

beforeEach(() => {
  resetStorageForTests();
  prefs = memoryPrefs();
  local = memoryLocal();
  setPrefsBackend(prefs);
  setLocalStoreForTests(local);
});

test("legacy keys copy once into Preferences and settings/units leave localStorage", async () => {
  local.setItem(SETTINGS_KEY, JSON.stringify({ tab: "toys", tool: "info", viz: "fft", zoom: "20-20000", deviceId: "" }));
  local.setItem(UNITS_KEY, "american");
  local.setItem(THEME_KEY, "1970s");
  local.setItem(LANG_KEY, "fr");

  await migrateLegacyStorage();

  assert.equal(prefs.data.get(UNITS_KEY), "american");
  assert.equal(prefs.data.get(THEME_KEY), "1970s");
  assert.equal(prefs.data.get(LANG_KEY), "fr");
  assert.equal(JSON.parse(prefs.data.get(SETTINGS_KEY)!).tab, "toys");
  assert.equal(local.getItem(SETTINGS_KEY), null);
  assert.equal(local.getItem(UNITS_KEY), null);
  assert.equal(local.getItem(THEME_KEY), "1970s");
  assert.equal(local.getItem(LANG_KEY), "fr");

  local.setItem(UNITS_KEY, "metric");
  await migrateLegacyStorage();
  assert.equal(prefs.data.get(UNITS_KEY), "american");
  assert.equal(readCached(UNITS_KEY), "american");
});

test("Preferences wins over a later localStorage value", async () => {
  prefs.data.set(THEME_KEY, "1960s");
  prefs.data.set(LANG_KEY, "es");
  prefs.data.set(UNITS_KEY, "metric");
  local.setItem(THEME_KEY, "1970s");
  local.setItem(LANG_KEY, "fr");
  local.setItem(UNITS_KEY, "american");

  await migrateLegacyStorage();

  assert.equal(readCached(THEME_KEY), "1960s");
  assert.equal(readCached(LANG_KEY), "es");
  assert.equal(readCached(UNITS_KEY), "metric");
  assert.equal(local.getItem(THEME_KEY), "1960s");
  assert.equal(local.getItem(LANG_KEY), "es");
});

test("invalid stored values are ignored", async () => {
  prefs.data.set(THEME_KEY, "neon");
  prefs.data.set(LANG_KEY, "de");
  prefs.data.set(UNITS_KEY, "imperial");
  prefs.data.set(SETTINGS_KEY, "{not json");
  local.setItem(THEME_KEY, "1980s");
  local.setItem(LANG_KEY, "tlh");
  local.setItem(UNITS_KEY, "metric");
  local.setItem(SETTINGS_KEY, JSON.stringify({ tab: "graph", zoom: "20-80" }));

  await migrateLegacyStorage();

  assert.equal(readCached(THEME_KEY), "1980s");
  assert.equal(readCached(LANG_KEY), "tlh");
  assert.equal(readCached(UNITS_KEY), "metric");
  assert.equal(loadSettings().tab, "graph");
  assert.equal(loadSettings().zoom, "20-80");
});

test("legacy zoom presets rewrite to 60-2800 and unknown zoom falls back", async () => {
  local.setItem(SETTINGS_KEY, JSON.stringify({ tab: "data", zoom: "80-3000" }));
  await migrateLegacyStorage();
  assert.equal(loadSettings().zoom, "60-2800");
  assert.equal(JSON.parse(prefs.data.get(SETTINGS_KEY)!).zoom, "60-2800");

  resetStorageForTests();
  prefs = memoryPrefs();
  local = memoryLocal();
  setPrefsBackend(prefs);
  setLocalStoreForTests(local);
  local.setItem(SETTINGS_KEY, JSON.stringify({ tab: "toys", zoom: "60-2500" }));
  await migrateLegacyStorage();
  assert.equal(loadSettings().zoom, "60-2800");

  await saveSettings({ zoom: "nope" });
  assert.equal(loadSettings().zoom, "20-20000");
  assert.equal(loadSettings().tab, "toys");
});

test("saved toys tab is kept", async () => {
  local.setItem(SETTINGS_KEY, JSON.stringify({ tab: "toys", tool: "leak" }));
  await migrateLegacyStorage();
  assert.equal(loadSettings().tab, "toys");
  assert.equal(loadSettings().tool, "leak");
});

test("missing or unknown dataSort falls back to priority and meter persists", async () => {
  local.setItem(SETTINGS_KEY, JSON.stringify({ tab: "data", zoom: "20-20000" }));
  await migrateLegacyStorage();
  assert.equal(loadSettings().dataSort, "priority");

  await saveSettings({ dataSort: "meter" });
  assert.equal(loadSettings().dataSort, "meter");
  assert.equal(JSON.parse(prefs.data.get(SETTINGS_KEY)!).dataSort, "meter");

  await saveSettings({ dataSort: "nope" });
  assert.equal(loadSettings().dataSort, "priority");
});
