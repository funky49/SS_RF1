import { useT } from "../utils/useI18n";

export function AircraftDetector({ hidden }: { hidden: boolean }) {
  const t = useT();
  return (
    <div className={hidden ? "toy-panel" : "toy-panel active"} data-tool-panel="aircraft" hidden={hidden}>
      <h3>{t("ac.title")}</h3>
      <p className="disclaimer">{t("det.disclaimer")}</p>
      <p className="hint" dangerouslySetInnerHTML={{ __html: t("ac.hint") }} />
      <p id="ac-result" className="result big">—</p>
      <p id="ac-conf" className="hint">{t("det.listening")}</p>
      <div className="det-bar"><div id="ac-bar" className="det-bar-fill" /></div>
      <div className="det-trend">
        <span id="ac-trend" className="trend-badge steady">{t("ac.steady")}</span>
        <span id="ac-trend-detail" className="hint">—</span>
      </div>
      <canvas id="ac-canvas" className="det-canvas" width={560} height={110} aria-label={t("ac.levelTime")} />
      <div className="det-axis">
        <span>{t("ac.minus20")}</span>
        <span>{t("ac.levelRel")}</span>
        <span>{t("ac.now")}</span>
      </div>
      <div className="metrics-grid det-grid">
        <div className="metric"><span className="metric-label">{t("ac.dom")}</span><span id="ac-dom" className="metric-value">— Hz</span></div>
        <div className="metric"><span className="metric-label">{t("ac.mod")}</span><span id="ac-mod" className="metric-value">—</span></div>
        <div className="metric"><span className="metric-label">{t("ac.f0")}</span><span id="ac-f0" className="metric-value">—</span></div>
        <div className="metric"><span className="metric-label">{t("ac.level")}</span><span id="ac-level" className="metric-value">— dB</span></div>
        <div className="metric"><span className="metric-label">{t("ac.levelTrend")}</span><span id="ac-slope" className="metric-value">—</span></div>
        <div className="metric"><span className="metric-label">{t("ac.pitchTrend")}</span><span id="ac-pslope" className="metric-value">—</span></div>
      </div>
    </div>
  );
}
