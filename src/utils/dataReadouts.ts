import { HUM_INTERVAL_MS } from "../config.ts";
import { micUnavailableReason, type AudioFrame } from "./audioEngine.ts";
import { analyzeHum, type HumResult } from "./hum.ts";
import { t } from "./i18n.ts";
import {
  compareLoudness,
  estimatePitch,
  hzToNote,
  peakFromTime,
  relativeDb,
  rmsFromTime,
  spectralCentroid,
  zcrFromTime,
} from "./metrics.ts";
import { clearPitchTrace, pushPitchTrace } from "./pitchTrace.ts";
import { dbHold, engine, humTracker, peakHold } from "./runtime.ts";

const HUM_STATUS = { none: "hum.none", possible: "hum.possible", likely: "hum.likely" } as const;

function setText(id: string, text: string) {
  const el = document.getElementById(id);
  if (el && el.textContent !== text) el.textContent = text;
}

export function renderHumHarmonics(r: HumResult | null) {
  const ol = document.getElementById("m-hum-harm");
  if (!ol) return;
  const harmonics = r ? r.harmonics : [1, 2, 3, 4].map((k) => ({ k, targetHz: 0, snrDb: 0, presence: 0 }));
  if (ol.children.length !== harmonics.length) {
    ol.innerHTML = harmonics.map(() => '<li><span class="hl"></span><span class="hb"><i></i></span><span class="hv"></span></li>').join("");
  }
  harmonics.forEach((h, i) => {
    const li = ol.children[i] as HTMLElement | undefined;
    if (!li) return;
    const on = !!r && h.presence >= 0.5;
    li.classList.toggle("on", on);
    const label = li.querySelector(".hl");
    const bar = li.querySelector(".hb i") as HTMLElement | null;
    const value = li.querySelector(".hv");
    if (label) label.textContent = h.targetHz ? `${h.targetHz} Hz` : ["50/60", "100/120", "150/180", "200/240"][i];
    const snr = r && h.presence > 0 && Number.isFinite(h.snrDb) ? Math.max(0, h.snrDb) : 0;
    if (bar) bar.style.width = `${Math.min(100, (snr / 60) * 100).toFixed(0)}%`;
    if (value) value.textContent = r && snr >= 3 ? `${snr.toFixed(0)} dB` : "—";
  });
}

export function renderHum(r: HumResult | null) {
  const card = document.getElementById("hum-card");
  if (!card) return;
  if (!r) {
    card.dataset.status = "none";
    setText("m-hum-status", "—");
    setText("m-hum-mains", engine.active ? t("hum.listeningEllipsis") : "—");
    setText("m-hum-level", "— dB");
    setText("m-hum-freq", "— Hz");
    renderHumHarmonics(null);
    return;
  }
  card.dataset.status = r.status;
  setText("m-hum-status", r.warmingUp && r.status === "none" ? t("hum.listening") : t(HUM_STATUS[r.status]));
  const mains = r.mains === "ambiguous" ? t("hum.ambiguous") : r.mains ? t("hum.mains", { hz: r.mains }) : t("hum.noHum");
  setText("m-hum-mains", mains);
  setText("m-hum-level", r.status === "none" ? "— dB" : `${r.levelDb.toFixed(0)} dB`);
  setText("m-hum-freq", r.fundamentalHz ? `${r.fundamentalHz.toFixed(2)} Hz` : "— Hz");
  renderHumHarmonics(r);
}

export function clearData() {
  setText("m-db", "— dB");
  setText("m-db-hold", t("data.holdEmpty"));
  setText("m-rms", "—");
  setText("m-peak", "—");
  setText("m-peak-hold", t("data.holdEmpty"));
  setText("m-pitch", "— Hz");
  setText("m-note", "—");
  clearPitchTrace();
  setText("m-zcr", "—");
  setText("m-zcr-hz", "\u00a0");
  setText("m-centroid", "— Hz");
  setText("m-loudness", "— dB");
  setText("m-compare", t("data.likeEmpty"));
  const bar = document.getElementById("loudness-bar");
  if (bar) bar.style.width = "0%";
  const peak = document.getElementById("loudness-peak");
  if (peak) peak.style.left = "0%";
  renderHum(null);
}

export function updateData(frame: AudioFrame | null) {
  if (!frame) {
    clearData();
    return;
  }
  const samples = frame.timeFloat || frame.time;
  const rms = rmsFromTime(samples);
  const peak = peakFromTime(samples);
  const zcr = zcrFromTime(samples);
  const centroid = spectralCentroid(frame.freqFloat || frame.freq, frame.sampleRate, frame.fftSize);
  const pitch = estimatePitch(samples, frame.sampleRate);
  const note = hzToNote(pitch.hz);
  const db = relativeDb(rms);
  const dbH = dbHold.update(db);
  const peakH = peakHold.update(peak);

  setText("m-db", `${db.toFixed(1)} dB`);
  setText("m-db-hold", t("data.hold", { value: Number.isFinite(dbH) ? dbH.toFixed(1) : "—" }));
  setText("m-rms", rms.toFixed(4));
  setText("m-peak", peak.toFixed(4));
  setText("m-peak-hold", t("data.hold", { value: Number.isFinite(peakH) ? peakH.toFixed(4) : "—" }));
  setText("m-pitch", pitch.hz ? `${pitch.hz.toFixed(1)} Hz` : "— Hz");
  setText("m-note", pitch.hz ? `${note.name}${note.octave} (${note.cents >= 0 ? "+" : ""}${note.cents}¢)` : "—");
  pushPitchTrace(pitch.hz);
  setText("m-zcr", zcr.toFixed(3));
  setText("m-zcr-hz", zcr > 0 ? `≈ ${Math.round((zcr * frame.sampleRate) / 2)} Hz` : "\u00a0");
  setText("m-centroid", centroid > 0 ? `${centroid.toFixed(0)} Hz` : "— Hz");

  const pct = Math.max(0, Math.min(100, ((db + 20) / 120) * 100));
  const holdPct = Number.isFinite(dbH) ? Math.max(0, Math.min(100, ((dbH + 20) / 120) * 100)) : 0;
  const bar = document.getElementById("loudness-bar");
  const hold = document.getElementById("loudness-peak");
  if (bar) bar.style.width = `${pct}%`;
  if (hold) hold.style.left = `${holdPct}%`;
  setText("m-loudness", `${db.toFixed(1)} dB`);
  setText("m-compare", t("data.like", { text: compareLoudness(db) }));
}

export function updateHum(now: number, lastHumAt: number) {
  if (!engine.active) return lastHumAt;
  if (now - lastHumAt < HUM_INTERVAL_MS) return lastHumAt;
  if (now - lastHumAt > 1500) humTracker.reset();
  const win = engine.pullHumWindow();
  if (!win) return now;
  renderHum(humTracker.update(analyzeHum(win, engine.sampleRate), now / 1000));
  return now;
}

export function micErrorText(err: unknown) {
  const reason = micUnavailableReason();
  if (reason) return reason;
  const name = err && typeof err === "object" && "name" in err ? String((err as { name?: string }).name || "") : "";
  const message = err && typeof err === "object" && "message" in err ? String((err as { message?: string }).message || err) : String(err ?? "");
  if (name === "NotAllowedError" || name === "SecurityError") return t("mic.blockedHelp");
  if (name === "NotFoundError" || name === "OverconstrainedError") return t("mic.notFound");
  if (name === "NotReadableError") return t("mic.busy");
  return t("mic.startFail", { detail: message });
}
