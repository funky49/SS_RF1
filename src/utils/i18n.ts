import { getLang, type LangId } from "./lang";
import en from "./localeEn";
import fr from "./localeFr";
import es from "./localeEs";
import tlh from "./localeTlh";

const CATALOGS: Record<LangId, Record<string, string>> = { en, fr, es, tlh };

function catalog(lang: LangId = getLang()) {
  return CATALOGS[lang] || en;
}

export function t(key: string, vars: Record<string, unknown> = {}, lang: LangId = getLang()) {
  const table = catalog(lang);
  let text = table[key] ?? en[key] ?? key;
  return String(text).replace(/\{(\w+)\}/g, (_, name: string) => (vars[name] == null ? "" : String(vars[name])));
}

export function applyDocumentLang() {
  const meta = document.querySelector?.('meta[name="description"]');
  if (meta) meta.setAttribute("content", t("meta.description"));
  document.title = "SpectraSeer";
}

export function catalogKeys(lang: LangId = "en") {
  return Object.keys(catalog(lang));
}
