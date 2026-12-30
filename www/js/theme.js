const STORAGE_KEY = "soundseer.theme.v1";

export const THEME_1960S = "1960s";
export const THEME_1970S = "1970s";
export const THEME_1980S = "1980s";
export const THEMES = [THEME_1960S, THEME_1970S, THEME_1980S];
export const DEFAULT_THEME = THEME_1980S;

const listeners = new Set();
let current = null;

export function isTheme(value) {
  return THEMES.includes(value);
}

function readStored() {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    return isTheme(raw) ? raw : null;
  } catch {
    return null;
  }
}

function applyTheme(theme) {
  const root = globalThis.document?.documentElement;
  if (!root) return;
  root.dataset.theme = theme;
  const meta = globalThis.document.querySelector?.('meta[name="theme-color"]');
  if (!meta || typeof globalThis.getComputedStyle !== "function") return;
  const canvas = globalThis.getComputedStyle(root).getPropertyValue("--bg-canvas").trim();
  if (canvas) meta.setAttribute("content", canvas);
}

export function getTheme() {
  if (!current) {
    current = readStored() || DEFAULT_THEME;
    applyTheme(current);
  }
  return current;
}

export function setTheme(theme) {
  if (!isTheme(theme)) return getTheme();
  const changed = theme !== getTheme();
  current = theme;
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, theme);
  } catch {
    /* ignore quota */
  }
  applyTheme(theme);
  if (changed) listeners.forEach((fn) => fn(theme));
  return theme;
}

export function onThemeChange(fn, { immediate = false } = {}) {
  listeners.add(fn);
  if (immediate) fn(getTheme());
  return () => listeners.delete(fn);
}

export function resetThemeForTests() {
  current = null;
  listeners.clear();
}
