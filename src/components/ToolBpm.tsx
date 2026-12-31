import { toys } from "../utils/runtime";
import { useT } from "../utils/useI18n";

export function ToolBpm({ hidden }: { hidden: boolean }) {
  const t = useT();
  return (
    <div className={hidden ? "toy-panel" : "toy-panel active"} data-tool-panel="bpm" hidden={hidden}>
      <h3>{t("bpm.title")}</h3>
      <p className="hint">{t("bpm.hint")}</p>
      <div className="btn-row">
        <button id="bpm-tap" className="btn" type="button" onClick={() => toys.tapBpm()}>
          {t("bpm.tap")}
        </button>
        <button id="bpm-reset" className="btn btn-ghost" type="button" onClick={() => toys.resetBpmTaps()}>
          {t("bpm.reset")}
        </button>
      </div>
      <p id="bpm-result" className="result">{t("bpm.result", { auto: "—", tap: "—" })}</p>
    </div>
  );
}
