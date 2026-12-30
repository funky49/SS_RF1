import { DEFAULT_LANG, LANG_KEY, LANGS, type LangId } from "../config.ts";
import { isLangValue, readPaintCache, writePref } from "./storage.ts";

type Listener = (lang: LangId) => void;

const listeners = new Set<Listener>();
let current: LangId | null = null;

export { LANGS, DEFAULT_LANG };
export type { LangId };
export const LANG_EN = "en" as const;
export const LANG_FR = "fr" as const;
export const LANG_ES = "es" as const;
export const LANG_TLH = "tlh" as const;

export function isLang(value: unknown): value is LangId {
  return isLangValue(value);
}

function applyLang(lang: LangId) {
  const root = globalThis.document?.documentElement;
  if (root) root.lang = lang;
}

export function getLang(): LangId {
  if (!current) {
    const stored = readPaintCache(LANG_KEY);
    current = isLang(stored) ? stored : DEFAULT_LANG;
    applyLang(current);
  }
  return current;
}

export function setLang(lang: string): LangId {
  if (!isLang(lang)) return getLang();
  const changed = lang !== getLang();
  current = lang;
  void writePref(LANG_KEY, lang);
  applyLang(lang);
  if (changed) listeners.forEach((fn) => fn(lang));
  return lang;
}

export function hydrateLang() {
  current = null;
  return getLang();
}

export function onLangChange(fn: Listener, { immediate = false } = {}) {
  listeners.add(fn);
  if (immediate) fn(getLang());
  return () => listeners.delete(fn);
}

export function resetLangForTests() {
  current = null;
  listeners.clear();
}
