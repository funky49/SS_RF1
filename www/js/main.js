import { AudioEngine, micUnavailableReason } from "./audio-engine.js";
import { loadSettings, saveSettings } from "./storage.js";
import {
  rmsFromTime,
  peakFromTime,
  zcrFromTime,
  spectralCentroid,
  estimatePitch,
  hzToNote,
  relativeDb,
  compareLoudness,
  PeakHold,
  BANDS,
  ZOOM_PRESETS,
} from "./metrics.js";
import { analyzeHum, HumTracker } from "./hum.js";
import { VisualizerHost, drawStripWave, renderBandButtons } from "./visualizers.js";
import { attachSpectrumGestures } from "./spectrum-zoom.js";
import { ToysController } from "./toys.js";
import { bindUnitsUI } from "./units-ui.js";
import { bindThemeUI } from "./theme-ui.js";
import { onThemeChange } from "./theme.js";
import { getThemeColors } from "./theme-colors.js";
import { initScopeUI } from "./scope-ui.js";
import { bindLangUI } from "./lang-ui.js";
import { onLangChange } from "./lang.js";
import { applyI18n, t } from "./i18n.js";
import { bindZoomUI } from "./zoom-ui.js";

const engine = new AudioEngine();
const settings = loadSettings();
const viz = new VisualizerHost(document.getElementById("viz-canvas"));
const toys = new ToysController(engine);
const dbHold = new PeakHold(0.5);
const peakHold = new PeakHold(0.4);
const humTracker = new HumTracker();
const HUM_INTERVAL_MS = 250;
let lastHumAt = 0;
const VIZ_MODES = ["waveform", "oscilloscope", "fft", "spectrogram", "circular", "waterfall"];
const TABS = ["data", "graph", "toys"];

const els = {
  app: document.getElementById("app"),
  splash: document.getElementById("splash"),
  micBtn: document.getElementById("btn-mic"),
  micSelect: document.getElementById("mic-select"),
  refreshMics: document.getElementById("btn-refresh-mics"),
  strip: document.getElementById("strip-wave"),
  graphPanel: document.getElementById("panel-graph"),
  graphStage: document.getElementById("graph-stage"),
  vizCanvas: document.getElementById("viz-canvas"),
  vizSelect: document.getElementById("viz-select"),
  zoomSelect: bindZoomUI(),
  fullscreen: document.getElementById("btn-fullscreen"),
  resetPeak: document.getElementById("btn-reset-peak"),
  graphPeakReset: document.getElementById("btn-graph-peak-reset"),
};

function showApp() {
  els.app.classList.remove("hidden");
  setTimeout(() => els.splash?.classList.add("hidden"), 1600);
}

function setTab(name) {
  if (!TABS.includes(name)) name = "data";
  document.querySelectorAll(".tab").forEach((t) => {
    const on = t.dataset.tab === name;
    t.classList.toggle("active", on);
    t.setAttribute("aria-selected", on ? "true" : "false");
  });
  document.querySelectorAll(".panel").forEach((p) => {
    const on = p.id === `panel-${name}`;
    p.classList.toggle("active", on);
    p.hidden = !on;
  });
  saveSettings({ tab: name });
}

function fillMicSelect(devices, selectedId) {
  const sel = els.micSelect;
  sel.innerHTML = "";
  if (!devices.length) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = t("mic.none");
    sel.appendChild(opt);
    return;
  }
  for (const d of devices) {
    const opt = document.createElement("option");
    opt.value = d.deviceId;
    opt.textContent = d.label || t("mic.fallback", { id: d.deviceId.slice(0, 8) });
    if (d.deviceId === selectedId) opt.selected = true;
    sel.appendChild(opt);
  }
}

engine.onDeviceChange = (devices, id) => {
  fillMicSelect(devices, id);
  saveSettings({ deviceId: id });
  toys.updateDeviceInfo();
};

function showMicNotice(text) {
  const el = document.getElementById("mic-error");
  el.textContent = text;
  el.classList.toggle("hidden", !text);
}

function micErrorText(err) {
  const reason = micUnavailableReason();
  if (reason) return reason;
  const name = err?.name || "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return t("mic.blockedHelp");
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return t("mic.notFound");
  }
  if (name === "NotReadableError") {
    return t("mic.busy");
  }
  return t("mic.startFail", { detail: err?.message || err });
}

function setMicButton(state) {
  els.micBtn.setAttribute("aria-pressed", state === "on" ? "true" : "false");
  els.micBtn.textContent = state === "on" ? t("mic.on") : state === "blocked" ? t("mic.blocked") : t("mic.enable");
  micUiState = state;
}

let micUiState = "off";

function resetLiveState() {
  humTracker.reset();
  lastHumAt = 0;
  dbHold.reset();
  peakHold.reset();
}

async function enableMic() {
  try {
    els.micBtn.disabled = true;
    els.micBtn.textContent = t("mic.starting");
    await engine.start(loadSettings().deviceId || "");
    setMicButton("on");
    showMicNotice("");
    resetLiveState();
    toys.updateDeviceInfo();
  } catch (err) {
    if (!micUnavailableReason()) console.warn("Mic start failed:", err?.name, err?.message);
    await engine.stop().catch(() => {});
    setMicButton("blocked");
    showMicNotice(micErrorText(err));
  } finally {
    els.micBtn.disabled = false;
  }
}

engine.onStreamEnded = async () => {
  await engine.stop();
  setMicButton("off");
  showMicNotice(t("mic.stopped"));
  toys.updateDeviceInfo();
};

els.micBtn.addEventListener("click", async () => {
  if (engine.active) {
    await engine.stop();
    setMicButton("off");
    toys.updateDeviceInfo();
    return;
  }
  await enableMic();
});

els.micSelect.addEventListener("change", async () => {
  const id = els.micSelect.value;
  saveSettings({ deviceId: id });
  if (engine.active) await engine.switchDevice(id);
});

els.refreshMics.addEventListener("click", async () => {
  if (micUnavailableReason()) {
    fillMicSelect([], "");
    return;
  }
  if (!engine.active) {
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      /* labels may stay empty */
    }
  }
  const devices = await engine.listMics();
  const saved = loadSettings().deviceId;
  const best = devices.some((d) => d.deviceId === saved) ? saved : engine.pickBestDevice(devices);
  fillMicSelect(devices, best);
});

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => setTab(tab.dataset.tab));
});

if (!VIZ_MODES.includes(settings.viz)) settings.viz = "fft";
if (settings.zoom === "80-3000" || settings.zoom === "60-2500") settings.zoom = "60-2800";
if (!ZOOM_PRESETS.includes(settings.zoom)) settings.zoom = "20-20000";
els.vizSelect.value = settings.viz;
els.zoomSelect.value = settings.zoom;
viz.setMode(settings.viz);
viz.setZoom(settings.zoom);

const bandZoomEl = document.getElementById("band-zoom");
renderBandButtons(bandZoomEl, (key) => viz.zoomToBand(key));
attachSpectrumGestures(els.vizCanvas, viz);

function syncBandButtons() {
  bandZoomEl.querySelectorAll(".band-btn").forEach((btn) => {
    const key = btn.dataset.band;
    const band = BANDS.find((b) => b.name === key);
    const on = key === viz.activeBand;
    btn.classList.toggle("active", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    btn.disabled = band ? !viz.bandAvailable(band) : false;
  });
  const active = bandZoomEl.querySelector(".band-btn.active");
  if (active) {
    const { offsetLeft: l, offsetWidth: w } = active;
    const view = bandZoomEl.clientWidth;
    if (l < bandZoomEl.scrollLeft || l + w > bandZoomEl.scrollLeft + view) {
      bandZoomEl.scrollTo({ left: l - (view - w) / 2, behavior: "smooth" });
    }
  }
}
viz.onActiveBandChange = syncBandButtons;
syncBandButtons();

function syncZoomEnabled() {
  els.zoomSelect.disabled = !viz.freqAxis();
}
syncZoomEnabled();

els.vizSelect.addEventListener("change", () => {
  viz.setMode(els.vizSelect.value);
  syncZoomEnabled();
  saveSettings({ viz: els.vizSelect.value });
});
els.zoomSelect.addEventListener("change", () => {
  viz.setZoom(els.zoomSelect.value, true);
  syncBandButtons();
  saveSettings({ zoom: els.zoomSelect.value });
});

function setStageFullscreen(on) {
  els.graphStage.classList.toggle("fullscreen", on);
  document.documentElement.classList.toggle("stage-fullscreen", on);
  els.fullscreen.textContent = on ? t("graph.exitFull") : t("graph.fullscreen");
  fullscreenOn = on;
}

let fullscreenOn = false;

els.fullscreen.addEventListener("click", async () => {
  const entering = !els.graphStage.classList.contains("fullscreen");
  setStageFullscreen(entering);
  try {
    if (entering && els.graphStage.requestFullscreen) await els.graphStage.requestFullscreen();
    else if (!entering && document.fullscreenElement) await document.exitFullscreen();
  } catch {
    /* CSS fullscreen still applies */
  }
});

document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement) setStageFullscreen(false);
});

document.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape" && els.graphStage.classList.contains("fullscreen") && !document.fullscreenElement) {
    setStageFullscreen(false);
  }
});

function resetHolds() {
  dbHold.reset();
  peakHold.reset();
  viz.resetPeak();
}

els.resetPeak.addEventListener("click", resetHolds);
els.graphPeakReset.addEventListener("click", () => viz.resetPeak());

const HUM_STATUS = { none: "hum.none", possible: "hum.possible", likely: "hum.likely" };

function setText(id, text) {
  const el = document.getElementById(id);
  if (el && el.textContent !== text) el.textContent = text;
}

function renderHumHarmonics(r) {
  const ol = document.getElementById("m-hum-harm");
  const harmonics = r ? r.harmonics : [1, 2, 3, 4].map((k) => ({ k, targetHz: 0, snrDb: 0, presence: 0 }));
  if (ol.children.length !== harmonics.length) {
    ol.innerHTML = harmonics.map(() => '<li><span class="hl"></span><span class="hb"><i></i></span><span class="hv"></span></li>').join("");
  }
  harmonics.forEach((h, i) => {
    const li = ol.children[i];
    const on = !!r && h.presence >= 0.5;
    li.classList.toggle("on", on);
    li.querySelector(".hl").textContent = h.targetHz ? `${h.targetHz} Hz` : ["50/60", "100/120", "150/180", "200/240"][i];
    const snr = r && h.presence > 0 && Number.isFinite(h.snrDb) ? Math.max(0, h.snrDb) : 0;
    li.querySelector(".hb i").style.width = `${Math.min(100, (snr / 60) * 100).toFixed(0)}%`;
    li.querySelector(".hv").textContent = r && snr >= 3 ? `${snr.toFixed(0)} dB` : "—";
  });
}

function renderHum(r) {
  const card = document.getElementById("hum-card");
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

function updateHum(now) {
  if (!engine.active) return;
  if (now - lastHumAt < HUM_INTERVAL_MS) return;
  if (now - lastHumAt > 1500) humTracker.reset();
  lastHumAt = now;
  const win = engine.pullHumWindow();
  if (!win) return;
  renderHum(humTracker.update(analyzeHum(win, engine.sampleRate), now / 1000));
}

const PITCH_TRACE_LEN = 180;
const pitchTrace = [];

function clearPitchTrace() {
  pitchTrace.length = 0;
  drawPitchTrace();
}

function pushPitchTrace(hz) {
  pitchTrace.push(hz > 0 ? hz : 0);
  if (pitchTrace.length > PITCH_TRACE_LEN) pitchTrace.shift();
  drawPitchTrace();
}

function drawPitchTrace() {
  const canvas = document.getElementById("pitch-trace");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  const colors = getThemeColors();
  ctx.fillStyle = colors.window;
  ctx.fillRect(0, 0, w, h);
  const valid = pitchTrace.filter((hz) => hz > 0);
  if (!valid.length) return;

  let lo = Math.min(...valid);
  let hi = Math.max(...valid);
  const minSpan = 8;
  if (hi - lo < minSpan) {
    const mid = (hi + lo) / 2;
    lo = mid - minSpan / 2;
    hi = mid + minSpan / 2;
  } else {
    const pad = (hi - lo) * 0.12;
    lo -= pad;
    hi += pad;
  }

  const xAt = (i) => {
    const slot = PITCH_TRACE_LEN - pitchTrace.length + i;
    return (slot / (PITCH_TRACE_LEN - 1)) * (w - 1);
  };
  const yAt = (hz) => h - 3 - ((hz - lo) / (hi - lo)) * (h - 6);

  ctx.strokeStyle = colors.trace;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  let drawing = false;
  for (let i = 0; i < pitchTrace.length; i++) {
    const hz = pitchTrace[i];
    if (!(hz > 0)) {
      drawing = false;
      continue;
    }
    const x = xAt(i);
    const y = yAt(hz);
    if (!drawing) {
      ctx.moveTo(x, y);
      drawing = true;
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.stroke();
}

function clearData() {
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
  document.getElementById("loudness-bar").style.width = "0%";
  renderHum(null);
}

function updateData(frame) {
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
  document.getElementById("loudness-bar").style.width = `${pct}%`;
  document.getElementById("loudness-peak").style.left = `${holdPct}%`;
  setText("m-loudness", `${db.toFixed(1)} dB`);
  setText("m-compare", t("data.like", { text: compareLoudness(db) }));
}

let lastInfo = 0;
const dataPanel = document.getElementById("panel-data");
let dataWasLive = false;

function loop() {
  const frame = engine.active ? engine.pull() : null;
  drawStripWave(els.strip, frame?.time || null);
  if (!dataPanel.hidden) {
    if (frame || dataWasLive) updateData(frame);
    dataWasLive = !!frame;
    if (frame) updateHum(performance.now());
  }
  if (!els.graphPanel.hidden) {
    viz.draw(frame ? engine.pullSpectrum(frame, viz.desiredFftSize(frame.sampleRate)) : null);
  }
  toys.tick(frame);
  if (frame && performance.now() - lastInfo > 2000 && toys.isToolVisible("info")) {
    toys.updateDeviceInfo();
    lastInfo = performance.now();
  }
  requestAnimationFrame(loop);
}

const defsBtn = document.getElementById("btn-defs");
const metricsGrid = document.getElementById("metrics-grid");
function showDefs(on) {
  metricsGrid.classList.toggle("show-defs", on);
  defsBtn.setAttribute("aria-expanded", on ? "true" : "false");
  defsBtn.textContent = on ? t("data.defsHide") : t("data.defsShow");
  defsOn = on;
}

let defsOn = false;
defsBtn.addEventListener("click", () => {
  const on = !metricsGrid.classList.contains("show-defs");
  showDefs(on);
  saveSettings({ showDefs: on });
});
showDefs(!!settings.showDefs);

document.addEventListener("visibilitychange", () => {
  if (document.hidden) engine.suspendWhileHidden();
  else engine.resumeIfSuspended();
});
// A resume without a user gesture can be refused; the next tap anywhere retries it.
document.addEventListener("pointerdown", () => engine.resumeIfSuspended(), { capture: true, passive: true });

let buildInfo = null;
fetch("build-info.json", { cache: "no-store" })
  .then((r) => (r.ok ? r.json() : null))
  .then((b) => {
    const el = document.getElementById("build-info");
    if (!el || !b) return;
    el.textContent = b.sha && b.sha !== "dev" ? [b.sha, b.branch, b.date].filter(Boolean).join(" · ") : t("settings.unstamped");
    buildInfo = b;
  })
  .catch(() => {});

// Init UI from settings
renderHum(null);
const micReason = micUnavailableReason();
if (micReason) {
  const warn = document.getElementById("secure-warning");
  warn.textContent = micReason;
  warn.classList.remove("hidden");
}
setTab(settings.tab || "data");
toys.selectTool(settings.tool || "info");
document.querySelectorAll(".toy-btn").forEach((btn) => {
  btn.addEventListener("click", () => saveSettings({ tool: btn.dataset.tool }));
});

bindUnitsUI();
bindThemeUI();
bindLangUI();
applyI18n();
showDefs(defsOn);
clearData();
toys.onLangChange();
onThemeChange(() => {
  viz.onThemeChanged();
  const all = bandZoomEl.querySelector('[data-band="all"]');
  if (all) all.style.setProperty("--c", getThemeColors().muted);
  drawPitchTrace();
});
onLangChange(() => {
  applyI18n();
  renderBandButtons(bandZoomEl, (key) => viz.zoomToBand(key));
  syncBandButtons();
  const all = bandZoomEl.querySelector('[data-band="all"]');
  if (all) all.style.setProperty("--c", getThemeColors().muted);
  setMicButton(engine.active ? "on" : micUiState === "blocked" ? "blocked" : "off");
  showDefs(defsOn);
  setStageFullscreen(fullscreenOn);
  renderHum(engine.active ? humTracker.last : null);
  if (!engine.active) clearData();
  toys.onLangChange();
  toys.updateDeviceInfo();
  const micReasonNow = micUnavailableReason();
  if (micReasonNow) {
    const warn = document.getElementById("secure-warning");
    warn.textContent = micReasonNow;
    warn.classList.remove("hidden");
  }
  const buildEl = document.getElementById("build-info");
  if (buildEl && buildInfo) {
    buildEl.textContent = buildInfo.sha && buildInfo.sha !== "dev"
      ? [buildInfo.sha, buildInfo.branch, buildInfo.date].filter(Boolean).join(" · ")
      : t("settings.unstamped");
  }
  if (els.micSelect.options.length === 1 && els.micSelect.options[0].value === "") {
    els.micSelect.options[0].textContent = engine.active ? t("mic.none") : t("mic.default");
  }
});
initScopeUI({
  host: viz,
  vizSelect: els.vizSelect,
  stage: els.graphStage,
  canvas: document.getElementById("viz-canvas"),
});

showApp();
loop();

// Expose for debugging on device
window.SoundSeer = { engine, viz, toys, settings: () => loadSettings() };
