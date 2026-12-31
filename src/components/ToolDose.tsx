import { toys } from "../utils/runtime";
import { useT } from "../utils/useI18n";

export function ToolDose({ hidden }: { hidden: boolean }) {
  const t = useT();
  return (
    <div className={hidden ? "toy-panel" : "toy-panel active"} data-tool-panel="dose" hidden={hidden}>
      <h3>{t("dose.title")}</h3>
      <p className="hint">{t("dose.hint")}</p>
      <div className="btn-row">
        <button id="dose-start" className="btn" type="button" onClick={() => toys.startDose()}>
          {t("dose.start")}
        </button>
        <button id="dose-pause" className="btn btn-ghost" type="button" onClick={() => toys.pauseDose()}>
          {t("dose.pause")}
        </button>
        <button id="dose-reset" className="btn btn-ghost" type="button" onClick={() => toys.resetDose()}>
          {t("dose.reset")}
        </button>
      </div>
      <p id="dose-result" className="result">—</p>
    </div>
  );
}
