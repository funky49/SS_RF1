import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { HumCard } from "../components/HumCard";
import { LoudnessBlock } from "../components/LoudnessBlock";
import { MetricCard } from "../components/MetricCard";
import { MicPicker, type MicOption } from "../components/MicPicker";
import { clearData, renderHum } from "../utils/dataReadouts";
import { engine, humTracker } from "../utils/runtime";
import { loadSettings, saveSettings } from "../utils/storage";
import { useLang, useT } from "../utils/useI18n";

type DataPageProps = {
  hidden: boolean;
  ready: boolean;
  devices: MicOption[];
  selectedId: string;
  micPlaceholder: string;
  onMicChange: (id: string) => void;
  onRescan: () => void;
  onResetPeak: () => void;
};

export function DataPage({
  hidden,
  ready,
  devices,
  selectedId,
  micPlaceholder,
  onMicChange,
  onRescan,
  onResetPeak,
}: DataPageProps) {
  const t = useT();
  const lang = useLang();
  const [defsOn, setDefsOn] = useState(false);
  const [disclaimerOn, setDisclaimerOn] = useState(true);
  const disclaimerSeen = useRef(false);

  useLayoutEffect(() => {
    clearData();
  }, []);

  useEffect(() => {
    if (!hidden) {
      disclaimerSeen.current = true;
      return;
    }
    if (disclaimerSeen.current) setDisclaimerOn(false);
  }, [hidden]);

  useEffect(() => {
    if (ready) setDefsOn(!!loadSettings().showDefs);
  }, [ready]);

  useEffect(() => {
    if (!engine.active) clearData();
    else renderHum(humTracker.last);
  }, [lang]);

  function toggleDefs() {
    const on = !defsOn;
    setDefsOn(on);
    void saveSettings({ showDefs: on });
  }

  return (
    <section id="panel-data" className="panel" role="tabpanel" hidden={hidden}>
      {disclaimerOn ? <p className="disclaimer">{t("data.disclaimer")}</p> : null}
      <MicPicker
        devices={devices}
        selectedId={selectedId}
        placeholder={micPlaceholder}
        onChange={onMicChange}
        onRescan={onRescan}
      />
      <div className="data-head">
        <button
          id="btn-defs"
          className="btn btn-ghost btn-small"
          type="button"
          aria-expanded={defsOn ? "true" : "false"}
          aria-controls="metrics-grid"
          onClick={toggleDefs}
        >
          {defsOn ? t("data.defsHide") : t("data.defsShow")}
        </button>
      </div>
      <div id="metrics-grid" className={defsOn ? "metrics-grid show-defs" : "metrics-grid"}>
        <MetricCard title={t("data.levelTitle")} label={t("data.level")} valueId="m-db" holdId="m-db-hold" def={t("data.levelDef")} />
        <MetricCard title={t("data.rmsTitle")} label="RMS" valueId="m-rms" def={t("data.rmsDef")} />
        <MetricCard title={t("data.peakTitle")} label={t("data.peak")} valueId="m-peak" holdId="m-peak-hold" def={t("data.peakDef")} />
        <MetricCard title={t("data.pitchTitle")} label={t("data.pitch")} valueId="m-pitch" holdId="m-note" def={t("data.pitchDef")}>
          <canvas id="pitch-trace" width={320} height={56} aria-hidden="true" />
        </MetricCard>
        <MetricCard title={t("data.zcrTitle")} label="ZCR" valueId="m-zcr" holdId="m-zcr-hz" def={t("data.zcrDef")} />
        <MetricCard title={t("data.centroidTitle")} label={t("data.centroid")} valueId="m-centroid" def={t("data.centroidDef")} />
        <HumCard />
      </div>
      <LoudnessBlock onReset={onResetPeak} />
    </section>
  );
}
