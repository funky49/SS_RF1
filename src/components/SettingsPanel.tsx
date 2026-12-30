import { useEffect, useState } from "react";
import { LANGS, THEMES, type LangId, type ThemeId, type UnitSystem } from "../config";
import { setLang } from "../utils/lang";
import { getTheme, setTheme } from "../utils/theme";
import { AMERICAN, METRIC, getSystem, setSystem } from "../utils/units";
import { useLang, useT } from "../utils/useI18n";

function formatBuild(info: { sha?: string; branch?: string; date?: string } | null, unstamped: string) {
  if (!info || !info.sha || info.sha === "dev") return unstamped;
  return [info.sha, info.branch, info.date].filter(Boolean).join(" · ");
}

export function SettingsPanel() {
  const t = useT();
  const lang = useLang();
  const [units, setUnits] = useState<UnitSystem>(getSystem);
  const [theme, setThemeState] = useState<ThemeId>(getTheme);
  const [build, setBuild] = useState("—");

  useEffect(() => {
    let cancelled = false;
    fetch("./build-info.json", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((info) => {
        if (!cancelled) setBuild(formatBuild(info, t("settings.unstamped")));
      })
      .catch(() => {
        if (!cancelled) setBuild(t("settings.unstamped"));
      });
    return () => {
      cancelled = true;
    };
  }, [lang, t]);

  return (
    <div id="settings-block" className="settings-block">
      <h2>{t("settings.title")}</h2>
      <div className="settings-row settings-prefs">
        <div className="settings-pref">
          <span className="settings-label" id="units-label">{t("settings.units")}</span>
          <div className="seg" role="group" aria-labelledby="units-label">
            <button
              className="seg-btn"
              type="button"
              aria-pressed={units === METRIC}
              onClick={() => setUnits(setSystem(METRIC))}
            >
              {t("settings.metric")}
            </button>
            <button
              className="seg-btn"
              type="button"
              aria-pressed={units === AMERICAN}
              onClick={() => setUnits(setSystem(AMERICAN))}
            >
              {t("settings.american")}
            </button>
          </div>
        </div>
        <div className="settings-pref">
          <span className="settings-label" id="lang-label">{t("settings.language")}</span>
          <div className="seg seg-lang" role="group" aria-labelledby="lang-label">
            {LANGS.map((id: LangId) => (
              <button
                key={id}
                className="seg-btn"
                type="button"
                aria-pressed={lang === id}
                onClick={() => setLang(id)}
              >
                {id === "en" ? "English" : id === "fr" ? "Français" : id === "es" ? "Español" : lang === "tlh" ? "tlhIngan Hol" : "Klingon"}
              </button>
            ))}
          </div>
        </div>
        <div className="settings-pref">
          <span className="settings-label" id="theme-label">{t("settings.theme")}</span>
          <div className="seg" role="group" aria-labelledby="theme-label">
            {THEMES.map((id) => (
              <button
                key={id}
                className="seg-btn"
                type="button"
                aria-pressed={theme === id}
                onClick={() => setThemeState(setTheme(id))}
              >
                {id}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="settings-row settings-build">
        <span className="settings-label">{t("settings.build")}</span>
        <span id="build-info" className="build-info">{build}</span>
      </div>
    </div>
  );
}
