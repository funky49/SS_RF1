import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { HumCard } from "../components/HumCard";
import { LoudnessBlock } from "../components/LoudnessBlock";
import { MetricCard } from "../components/MetricCard";
import { MicPicker, type MicOption } from "../components/MicPicker";
import { DATA_SORTS, DEFAULT_DATA_SORT, type DataSort } from "../config";
import { clearData, renderHum } from "../utils/dataReadouts";
import { engine, humTracker } from "../utils/runtime";
import { isDataSortValue, loadSettings, saveSettings } from "../utils/storage";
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

const SORT_KEYS: Record<DataSort, string> = {
  priority: "data.sortPriority",
  meter: "data.sortMeter",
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
  const [dataSort, setDataSort] = useState<DataSort>(DEFAULT_DATA_SORT);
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
    if (!ready) return;
    const settings = loadSettings();
    setDefsOn(!!settings.showDefs);
    setDataSort(isDataSortValue(settings.dataSort) ? settings.dataSort : DEFAULT_DATA_SORT);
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

  function onSortChange(next: string) {
    if (!isDataSortValue(next)) return;
    setDataSort(next);
    void saveSettings({ dataSort: next });
  }

  return (
    <section id="panel-data" className="panel" role="tabpanel" hidden={hidden}>
      {disclaimerOn ? <p className="disclaimer">{t("data.disclaimer")}</p> : null}
      <div className="data-input">
        <MicPicker
          devices={devices}
          selectedId={selectedId}
          placeholder={micPlaceholder}
          onChange={onMicChange}
          onRescan={onRescan}
        />
        <div className="data-tools">
          <label className="data-sort" htmlFor="data-sort">
            <span>{t("data.sort")}</span>
            <select id="data-sort" value={dataSort} onChange={(event) => onSortChange(event.target.value)}>
              {DATA_SORTS.map((id) => (
                <option key={id} value={id}>{t(SORT_KEYS[id])}</option>
              ))}
            </select>
          </label>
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
      </div>
      <div
        id="metrics-grid"
        className={defsOn ? "metrics-grid show-defs" : "metrics-grid"}
        data-sort={dataSort}
      >
        <MetricCard reading="level" title={t("data.levelTitle")} label={t("data.level")} valueId="m-db" holdId="m-db-hold" def={t("data.levelDef")} />
        <MetricCard reading="rms" title={t("data.rmsTitle")} label="RMS" valueId="m-rms" def={t("data.rmsDef")} />
        <MetricCard reading="peak" title={t("data.peakTitle")} label={t("data.peak")} valueId="m-peak" holdId="m-peak-hold" def={t("data.peakDef")} />
        <MetricCard reading="pitch" title={t("data.pitchTitle")} label={t("data.pitch")} valueId="m-pitch" holdId="m-note" def={t("data.pitchDef")}>
          <canvas id="pitch-trace" width={320} height={56} aria-hidden="true" />
        </MetricCard>
        <MetricCard reading="zcr" title={t("data.zcrTitle")} label="ZCR" valueId="m-zcr" holdId="m-zcr-hz" def={t("data.zcrDef")} />
        <MetricCard reading="centroid" title={t("data.centroidTitle")} label={t("data.centroid")} valueId="m-centroid" def={t("data.centroidDef")} />
        <HumCard />
        <LoudnessBlock onReset={onResetPeak} />
      </div>
    </section>
  );
}
