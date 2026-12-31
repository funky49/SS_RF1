import { useT } from "../utils/useI18n";

export function ToolInfo({ hidden }: { hidden: boolean }) {
  const t = useT();
  return (
    <div className={hidden ? "toy-panel" : "toy-panel active"} data-tool-panel="info" hidden={hidden}>
      <h3>{t("info.title")}</h3>
      <dl id="device-info" className="info-list" />
      <p className="hint">{t("info.hint")}</p>
    </div>
  );
}
