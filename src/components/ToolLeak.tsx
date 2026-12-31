import { toys } from "../utils/runtime";
import { useT } from "../utils/useI18n";

export function ToolLeak({ hidden }: { hidden: boolean }) {
  const t = useT();
  return (
    <div className={hidden ? "toy-panel" : "toy-panel active"} data-tool-panel="leak" hidden={hidden}>
      <h3>{t("leak.title")}</h3>
      <p className="hint">{t("leak.hint")}</p>
      <div className="btn-row">
        <button id="leak-reset" className="btn btn-ghost" type="button" onClick={() => toys.resetLeak()}>
          {t("leak.reset")}
        </button>
      </div>
      <p id="leak-result" className="result">—</p>
      <canvas id="leak-canvas" width={400} height={80} />
    </div>
  );
}
