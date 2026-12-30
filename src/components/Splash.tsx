import { useT } from "../utils/useI18n";

export function Splash({ hidden }: { hidden: boolean }) {
  const t = useT();
  return (
    <div id="splash" className={hidden ? "splash hidden" : "splash"} aria-live="polite">
      <div className="splash-mark" aria-hidden="true"></div>
      <h1 className="splash-title">SpectraSeer</h1>
      <p className="splash-sub">{t("splash.sub")}</p>
    </div>
  );
}
