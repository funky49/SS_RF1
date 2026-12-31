import { toys } from "../utils/runtime";
import { useT } from "../utils/useI18n";

export function MosquitoDetector({ hidden }: { hidden: boolean }) {
  const t = useT();
  return (
    <div className={hidden ? "toy-panel" : "toy-panel active"} data-tool-panel="mosquito" hidden={hidden}>
      <h3>{t("mq.title")}</h3>
      <p className="disclaimer">{t("det.disclaimer")}</p>
      <p className="hint" dangerouslySetInnerHTML={{ __html: t("mq.hint") }} />
      <div className="det-meter" aria-label={t("mq.confidence")}>
        <span id="mq-seg-none" className="seg on">{t("mq.none")}</span>
        <span id="mq-seg-possible" className="seg">{t("mq.possible")}</span>
        <span id="mq-seg-likely" className="seg">{t("mq.likely")}</span>
      </div>
      <div className="det-bar"><div id="mq-bar" className="det-bar-fill" /></div>
      <p id="mq-result" className="result big">—</p>
      <div className="metrics-grid det-grid">
        <div className="metric"><span className="metric-label">{t("mq.wingbeat")}</span><span id="mq-hz" className="metric-value">— Hz</span></div>
        <div className="metric"><span className="metric-label">{t("mq.aboveNoise")}</span><span id="mq-snr" className="metric-value">— dB</span></div>
        <div className="metric"><span className="metric-label">{t("mq.stability")}</span><span id="mq-stab" className="metric-value">—</span></div>
        <div className="metric"><span className="metric-label">{t("mq.harmonics")}</span><span id="mq-harm" className="metric-value">—</span></div>
      </div>
      <canvas id="mq-canvas" className="det-canvas" width={560} height={150} aria-label={t("mq.spectrum")} />
      <div className="det-axis"><span>300 Hz</span><span>600 Hz</span><span>900 Hz</span></div>
      <div className="btn-row det-opts">
        <label>
          <input
            id="mq-vibrate"
            type="checkbox"
            onChange={(ev) => toys.detectors.onAlertOption("mq-vibrate", ev.target.checked)}
          />{" "}
          <span>{t("mq.vibrate")}</span>
        </label>
        <label>
          <input
            id="mq-beep"
            type="checkbox"
            onChange={(ev) => toys.detectors.onAlertOption("mq-beep", ev.target.checked)}
          />{" "}
          <span>{t("mq.beep")}</span>
        </label>
      </div>
      <p id="mq-note" className="hint" />
      <h4 className="det-sub">{t("mq.detections")}</h4>
      <ol id="mq-log" className="det-log"><li className="empty">{t("mq.empty")}</li></ol>
      <div className="btn-row">
        <button id="mq-clear" className="btn btn-ghost" type="button" onClick={() => toys.detectors.clearLog()}>
          {t("mq.clear")}
        </button>
      </div>
    </div>
  );
}
