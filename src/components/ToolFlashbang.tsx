import { getSystem, temperature, unitLabel } from "../utils/units";
import { toys } from "../utils/runtime";
import { useT } from "../utils/useI18n";

export function ToolFlashbang({ hidden, unitsTick }: { hidden: boolean; unitsTick: number }) {
  const t = useT();
  const tempValue = String(Number(temperature(toys.fbTempC, getSystem()).value.toFixed(1)));
  return (
    <div className={hidden ? "toy-panel" : "toy-panel active"} data-tool-panel="flashbang" hidden={hidden}>
      <h3>{t("flash.title")}</h3>
      <p className="hint">{t("flash.hint")}</p>
      <label>
        <span>{t("flash.temp")}</span> (<span data-unit="temperature">{unitLabel("temperature")}</span>){" "}
        <input
          id="fb-temp"
          type="number"
          defaultValue={tempValue}
          key={`fb-temp-${unitsTick}`}
          step="1"
          onInput={() => toys.readTempInput()}
        />
      </label>
      <div className="btn-row">
        <button id="fb-flash" className="btn" type="button" onClick={() => toys.markFlash()}>
          {t("flash.flash")}
        </button>
        <button id="fb-bang" className="btn" type="button" onClick={() => toys.resolveFlashBang()}>
          {t("flash.bang")}
        </button>
        <button id="fb-arm" className="btn btn-ghost" type="button" onClick={() => toys.armFlash()}>
          {t("flash.arm")}
        </button>
      </div>
      <p id="fb-result" className="result">—</p>
    </div>
  );
}
