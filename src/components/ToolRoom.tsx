import { toys } from "../utils/runtime";
import { useT } from "../utils/useI18n";

export function ToolRoom({ hidden }: { hidden: boolean }) {
  const t = useT();
  return (
    <div className={hidden ? "toy-panel" : "toy-panel active"} data-tool-panel="room" hidden={hidden}>
      <h3>{t("room.title")}</h3>
      <p className="hint">{t("room.hint")}</p>
      <div className="btn-row">
        <button id="room-arm" className="btn" type="button" onClick={() => toys.armRoom()}>
          {t("room.arm")}
        </button>
        <button id="room-reset" className="btn btn-ghost" type="button" onClick={() => toys.resetRoom()}>
          {t("room.reset")}
        </button>
      </div>
      <p id="room-result" className="result">—</p>
    </div>
  );
}
