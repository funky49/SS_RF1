import {
  DEFAULT_TAB,
  DEFAULT_ZOOM,
  LANG_KEY,
  LANGS,
  LEGACY_ZOOMS,
  DATA_SORTS,
  DEFAULT_DATA_SORT,
  PAINT_CACHE_KEYS,
  REWRITTEN_ZOOM,
  SETTINGS_DEFAULTS,
  SETTINGS_KEY,
  STORAGE_KEYS,
  SYSTEMS,
  TABS,
  THEME_KEY,
  THEMES,
  UNITS_KEY,
  ZOOM_PRESETS,
  type DataSort,
  type LangId,
  type TabId,
  type ThemeId,
  type UnitSystem,
} from "../config.ts";
import { getPrefsBackend } from "./prefs.ts";

export type Settings = {
  tab: TabId;
  tool: string;
  viz: string;
  zoom: string;
  deviceId: string;
  showDefs?: boolean;
  dataSort: DataSort;
  scope?: Record<string, unknown>;
  [key: string]: unknown;
};

type LocalStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

const memory = new Map<string, string>();
let localOverride: LocalStore | null = null;

export function setLocalStoreForTests(store: LocalStore | null) {
  localOverride = store;
}

export function resetStorageForTests() {
  memory.clear();
  localOverride = null;
}

function localStore(): LocalStore | null {
  if (localOverride) return localOverride;
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function readLocal(key: string): string | null {
  try {
    return localStore()?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function writeLocal(key: string, value: string) {
  try {
    localStore()?.setItem(key, value);
  } catch {
    /* quota or private mode */
  }
}

function removeLocal(key: string) {
  try {
    localStore()?.removeItem(key);
  } catch {
    /* ignore */
  }
}

function isPaintKey(key: string) {
  return (PAINT_CACHE_KEYS as readonly string[]).includes(key);
}

export function isThemeValue(value: unknown): value is ThemeId {
  return typeof value === "string" && (THEMES as readonly string[]).includes(value);
}

export function isLangValue(value: unknown): value is LangId {
  return typeof value === "string" && (LANGS as readonly string[]).includes(value);
}

export function isSystemValue(value: unknown): value is UnitSystem {
  return typeof value === "string" && (SYSTEMS as readonly string[]).includes(value);
}

export function isTabValue(value: unknown): value is TabId {
  return typeof value === "string" && (TABS as readonly string[]).includes(value);
}

export function isDataSortValue(value: unknown): value is DataSort {
  return typeof value === "string" && (DATA_SORTS as readonly string[]).includes(value);
}

function parseSettings(raw: string | null): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

function keyIsValid(key: string, raw: string | null): boolean {
  if (raw == null || raw === "") return false;
  if (key === THEME_KEY) return isThemeValue(raw);
  if (key === LANG_KEY) return isLangValue(raw);
  if (key === UNITS_KEY) return isSystemValue(raw);
  if (key === SETTINGS_KEY) return parseSettings(raw) != null;
  return false;
}

function rewriteZoom(zoom: unknown): string {
  const value = typeof zoom === "string" ? zoom : "";
  if ((LEGACY_ZOOMS as readonly string[]).includes(value)) return REWRITTEN_ZOOM;
  if ((ZOOM_PRESETS as readonly string[]).includes(value)) return value;
  return DEFAULT_ZOOM;
}

export function normalizeSettings(raw: Record<string, unknown> | null): { settings: Settings; changed: boolean } {
  const merged = { ...SETTINGS_DEFAULTS, ...(raw ?? {}) } as Settings;
  let changed = raw == null;
  if (!isTabValue(merged.tab)) {
    merged.tab = DEFAULT_TAB;
    changed = true;
  }
  const zoom = rewriteZoom(merged.zoom);
  if (merged.zoom !== zoom) {
    merged.zoom = zoom;
    changed = true;
  }
  if (!isDataSortValue(merged.dataSort)) {
    merged.dataSort = DEFAULT_DATA_SORT;
    changed = true;
  }
  return { settings: merged, changed };
}

async function durableGet(key: string): Promise<string | null> {
  try {
    const value = await getPrefsBackend().get(key);
    return value == null || value === "" ? null : value;
  } catch {
    return null;
  }
}

async function durableSet(key: string, value: string) {
  memory.set(key, value);
  await getPrefsBackend().set(key, value);
}

function refreshPaintCache() {
  const theme = memory.get(THEME_KEY);
  if (isThemeValue(theme)) writeLocal(THEME_KEY, theme);
  const lang = memory.get(LANG_KEY);
  if (isLangValue(lang)) writeLocal(LANG_KEY, lang);
}

export async function migrateLegacyStorage() {
  for (const key of STORAGE_KEYS) {
    const durable = await durableGet(key);
    if (keyIsValid(key, durable)) {
      memory.set(key, durable as string);
      continue;
    }
    const legacy = readLocal(key);
    if (!keyIsValid(key, legacy)) continue;
    await durableSet(key, legacy as string);
    if (!isPaintKey(key)) removeLocal(key);
  }
  refreshPaintCache();
  await persistNormalizedSettings();
}

async function persistNormalizedSettings() {
  const raw = memory.get(SETTINGS_KEY) ?? null;
  const parsed = parseSettings(raw);
  if (!parsed && raw == null) return;
  const { settings, changed } = normalizeSettings(parsed);
  if (!changed && parsed) return;
  if (!parsed) return;
  await durableSet(SETTINGS_KEY, JSON.stringify(settings));
}

export function readCached(key: string): string | null {
  return memory.get(key) ?? null;
}

export function loadSettings(): Settings {
  const parsed = parseSettings(memory.get(SETTINGS_KEY) ?? null);
  return normalizeSettings(parsed).settings;
}

export async function saveSettings(partial: Partial<Settings>) {
  const next = { ...loadSettings(), ...partial };
  const { settings } = normalizeSettings(next);
  await durableSet(SETTINGS_KEY, JSON.stringify(settings));
  return settings;
}

export async function writePref(key: string, value: string) {
  await durableSet(key, value);
  if (isPaintKey(key)) writeLocal(key, value);
}

export function readPaintCache(key: string): string | null {
  const cached = readCached(key);
  if (cached) return cached;
  return readLocal(key);
}
