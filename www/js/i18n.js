import { getLang } from "./lang.js";
import en from "./locales/en.js";
import fr from "./locales/fr.js";
import es from "./locales/es.js";
import tlh from "./locales/tlh.js";

const CATALOGS = { en, fr, es, tlh };

function catalog(lang = getLang()) {
  return CATALOGS[lang] || en;
}

export function t(key, vars = {}, lang = getLang()) {
  const table = catalog(lang);
  let text = table[key] ?? en[key] ?? key;
  return String(text).replace(/\{(\w+)\}/g, (_, name) => (vars[name] == null ? "" : String(vars[name])));
}

function applyAttr(el, spec) {
  for (const part of String(spec).split(",")) {
    const idx = part.indexOf(":");
    if (idx < 1) continue;
    const attr = part.slice(0, idx).trim();
    const key = part.slice(idx + 1).trim();
    if (attr && key) el.setAttribute(attr, t(key));
  }
}

export function applyI18n(root = document) {
  const scope = root?.querySelectorAll ? root : document;
  scope.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  scope.querySelectorAll("[data-i18n-html]").forEach((el) => {
    el.innerHTML = t(el.dataset.i18nHtml);
  });
  scope.querySelectorAll("[data-i18n-attr]").forEach((el) => {
    applyAttr(el, el.dataset.i18nAttr);
  });
  const meta = document.querySelector?.('meta[name="description"]');
  if (meta) meta.setAttribute("content", t("meta.description"));
}

export function catalogKeys(lang = "en") {
  return Object.keys(catalog(lang));
}
