import { DEFAULT_THEME, THEME_CANVAS, THEME_KEY, THEMES, type ThemeId } from "../config.ts";
import { isThemeValue, readPaintCache, writePref } from "./storage.ts";

type Listener = (theme: ThemeId) => void;

const listeners = new Set<Listener>();
let current: ThemeId | null = null;

export { THEMES, DEFAULT_THEME };
export type { ThemeId };
export const THEME_1960S = "1960s" as const;
export const THEME_1970S = "1970s" as const;
export const THEME_1980S = "1980s" as const;

export function isTheme(value: unknown): value is ThemeId {
  return isThemeValue(value);
}

function applyTheme(theme: ThemeId) {
  const root = globalThis.document?.documentElement;
  if (!root) return;
  root.dataset.theme = theme;
  const meta = globalThis.document.querySelector?.('meta[name="theme-color"]');
  if (!meta) return;
  const canvas =
    typeof globalThis.getComputedStyle === "function"
      ? globalThis.getComputedStyle(root).getPropertyValue("--bg-canvas").trim()
      : "";
  meta.setAttribute("content", canvas || THEME_CANVAS[theme]);
}

export function getTheme(): ThemeId {
  if (!current) {
    const stored = readPaintCache(THEME_KEY);
    current = isTheme(stored) ? stored : DEFAULT_THEME;
    applyTheme(current);
  }
  return current;
}

export function setTheme(theme: string): ThemeId {
  if (!isTheme(theme)) return getTheme();
  const changed = theme !== getTheme();
  current = theme;
  void writePref(THEME_KEY, theme);
  applyTheme(theme);
  if (changed) listeners.forEach((fn) => fn(theme));
  return theme;
}

export function hydrateTheme() {
  current = null;
  return getTheme();
}

export function onThemeChange(fn: Listener, { immediate = false } = {}) {
  listeners.add(fn);
  if (immediate) fn(getTheme());
  return () => listeners.delete(fn);
}

export function resetThemeForTests() {
  current = null;
  listeners.clear();
}
