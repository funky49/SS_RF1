import { useT } from "../utils/useI18n";

export function ToolPeriodicity({ hidden }: { hidden: boolean }) {
  const t = useT();
  return (
    <div className={hidden ? "toy-panel" : "toy-panel active"} data-tool-panel="periodicity" hidden={hidden}>
      <h3>{t("period.title")}</h3>
      <p className="hint">{t("period.hint")}</p>
      <p id="period-result" className="result">—</p>
    </div>
  );
}
