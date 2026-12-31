import { toys } from "../utils/runtime";
import { useT } from "../utils/useI18n";

export function ToolSounds({ hidden }: { hidden: boolean }) {
  const t = useT();
  return (
    <div className={hidden ? "toy-panel" : "toy-panel active"} data-tool-panel="sounds" hidden={hidden}>
      <h3>{t("tools.sounds")}</h3>
      <div className="btn-row">
        <button className="btn" data-sound="sweep" type="button" onClick={() => { void toys.engine.playSweep(); }}>
          {t("sounds.sweep")}
        </button>
        <button className="btn" data-sound="quindar" type="button" onClick={() => { void toys.engine.playQuindar(); }}>
          {t("sounds.quindar")}
        </button>
        <button className="btn" data-sound="bird" type="button" onClick={() => { void toys.engine.playBird(); }}>
          {t("sounds.bird")}
        </button>
        <button className="btn" data-sound="noise" type="button" onClick={() => { void toys.engine.playNoiseHpf(); }}>
          {t("sounds.noise")}
        </button>
        <button className="btn btn-ghost" data-sound="stop" type="button" onClick={() => toys.engine.stopGenerators()}>
          {t("sounds.stop")}
        </button>
      </div>
    </div>
  );
}
