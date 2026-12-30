const STORAGE_KEY = "soundseer.lang.v1";

export const LANG_EN = "en";
export const LANG_FR = "fr";
export const LANG_ES = "es";
export const LANG_TLH = "tlh";
export const LANGS = [LANG_EN, LANG_FR, LANG_ES, LANG_TLH];
export const DEFAULT_LANG = LANG_EN;

const listeners = new Set();
let current = null;

export function isLang(value) {
  return LANGS.includes(value);
}

function readStored() {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    return isLang(raw) ? raw : null;
  } catch {
    return null;
  }
}

function applyLang(lang) {
  const root = globalThis.document?.documentElement;
  if (root) root.lang = lang;
}

export function getLang() {
  if (!current) {
    current = readStored() || DEFAULT_LANG;
    applyLang(current);
  }
  return current;
}

export function setLang(lang) {
  if (!isLang(lang)) return getLang();
  const changed = lang !== getLang();
  current = lang;
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, lang);
  } catch {
    /* ignore quota */
  }
  applyLang(lang);
  if (changed) listeners.forEach((fn) => fn(lang));
  return lang;
}

export function onLangChange(fn, { immediate = false } = {}) {
  listeners.add(fn);
  if (immediate) fn(getLang());
  return () => listeners.delete(fn);
}

export function resetLangForTests() {
  current = null;
  listeners.clear();
}
