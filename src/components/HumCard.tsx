import { useT } from "../utils/useI18n";

export function HumCard() {
  const t = useT();
  return (
    <div id="hum-card" className="metric metric-wide hum-card metric-hum" data-reading="hum" data-status="none" title={t("hum.title")}>
      <span className="metric-label">{t("hum.label")}</span>
      <div className="hum-row">
        <span id="m-hum-status" className="hum-badge" />
        <span id="m-hum-mains" className="metric-value" />
      </div>
      <div className="hum-stats">
        <span>{t("hum.aboveFloor")} <b id="m-hum-level" /></span>
        <span>{t("hum.fundamental")} <b id="m-hum-freq" /></span>
      </div>
      <ol id="m-hum-harm" className="hum-harm" aria-label={t("hum.harmAria")} />
      <p className="metric-def" dangerouslySetInnerHTML={{ __html: t("hum.def") }} />
      <p className="hint hum-note">{t("hum.note")}</p>
    </div>
  );
}
