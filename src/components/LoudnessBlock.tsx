import { useT } from "../utils/useI18n";

type LoudnessBlockProps = {
  onReset: () => void;
};

export function LoudnessBlock({ onReset }: LoudnessBlockProps) {
  const t = useT();
  return (
    <div className="loudness-block metric-loudness" data-reading="loudness">
      <h2>{t("data.loudness")}</h2>
      <div className="loudness-row">
        <div className="loudness-bar-wrap">
          <div id="loudness-bar" className="loudness-bar"></div>
          <div id="loudness-peak" className="loudness-peak"></div>
        </div>
        <div className="loudness-readout">
          <span id="m-loudness" className="metric-value" />
          <span id="m-compare" className="compare" />
        </div>
      </div>
      <button id="btn-reset-peak" className="btn btn-ghost" type="button" onClick={onReset}>
        {t("data.resetPeak")}
      </button>
    </div>
  );
}
