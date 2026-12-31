import { useT } from "../utils/useI18n";

export function ToolRpm({ hidden }: { hidden: boolean }) {
  const t = useT();
  return (
    <div className={hidden ? "toy-panel" : "toy-panel active"} data-tool-panel="rpm" hidden={hidden}>
      <h3>{t("rpm.title")}</h3>
      <p className="hint">{t("rpm.hint")}</p>
      <label>
        <span>{t("rpm.poles")}</span>
        <input id="rpm-poles" type="number" defaultValue={2} min={1} step={1} inputMode="numeric" />
      </label>
      <p id="rpm-result" className="result">—</p>
    </div>
  );
}
