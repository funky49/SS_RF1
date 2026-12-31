import { useT } from "../utils/useI18n";

export function ToolPitch({ hidden }: { hidden: boolean }) {
  const t = useT();
  return (
    <div className={hidden ? "toy-panel" : "toy-panel active"} data-tool-panel="pitch" hidden={hidden}>
      <h3>{t("pitch.title")}</h3>
      <p id="pitch-result" className="result big">—</p>
      <canvas id="pitch-canvas" width={400} height={100} />
    </div>
  );
}
