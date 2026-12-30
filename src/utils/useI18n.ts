import { useEffect, useState } from "react";
import { getLang, onLangChange, type LangId } from "./lang";
import { applyDocumentLang, t } from "./i18n";

export function useLang(): LangId {
  const [lang, setLangState] = useState<LangId>(getLang);
  useEffect(() => {
    const off = onLangChange((next) => {
      setLangState(next);
      applyDocumentLang();
    }, { immediate: true });
    return () => {
      off();
    };
  }, []);
  return lang;
}

export function useT() {
  useLang();
  return t;
}
