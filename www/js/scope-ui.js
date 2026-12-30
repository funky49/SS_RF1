import { loadSettings, saveSettings } from "./storage.js";
import { t } from "./i18n.js";
import { onLangChange } from "./lang.js";
import {
  TIME_DIVS_MS,
  GAINS,
  TRIGGER_MODES,
  H_DIVS,
  V_DIVS,
  DEFAULT_CONFIG,
  unitsPerDiv,
  clamp,
  formatNumber,
  formatTimeDiv,
  formatFrequency,
} from "./scope.js";

const MODE_KEYS = { auto: "scope.auto", normal: "scope.normal", off: "scope.off" };
const TRIG_KEYS = { STOP: "scope.stop", "TRIG'D": "scope.trigd", WAIT: "scope.wait", AUTO: "scope.autoTrig", FREE: "scope.free" };

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "text") node.textContent = v;
    else node.setAttribute(k, v);
  }
  for (const c of children) node.appendChild(c);
  return node;
}

function field(label, control) {
  return el("label", { class: "scope-field" }, [el("span", { text: label }), control]);
}

function select(options, selected) {
  const s = el("select");
  for (const [value, text] of options) {
    const o = el("option", { value: String(value), text });
    if (String(value) === String(selected)) o.selected = true;
    s.appendChild(o);
  }
  return s;
}

/**
 * Builds the compact scope control strip under the visualizer canvas. It is shown only while the
 * Oscilloscope view is selected and registers no listeners on the canvas, so GRAPH gestures
 * (pan / pinch) are left untouched.
 */
export function initScopeUI({ host, vizSelect, stage, canvas }) {
  const saved = loadSettings().scope || {};
  const cfg = { ...DEFAULT_CONFIG, ...saved };
  if (!TIME_DIVS_MS.includes(cfg.timeDivMs)) cfg.timeDivMs = DEFAULT_CONFIG.timeDivMs;
  if (!GAINS.includes(cfg.gain)) cfg.gain = DEFAULT_CONFIG.gain;
  if (!TRIGGER_MODES.includes(cfg.triggerMode)) cfg.triggerMode = DEFAULT_CONFIG.triggerMode;
  host.scope.setConfig(cfg);

  const timeSel = select(TIME_DIVS_MS.map((ms) => [ms, `${ms} ms`]), cfg.timeDivMs);
  const gainSel = select(GAINS.map((g) => [g, `x${g}`]), cfg.gain);
  const modeSel = select(TRIGGER_MODES.map((m) => [m, t(MODE_KEYS[m])]), cfg.triggerMode);
  const freezeBtn = el("button", { type: "button", class: "btn scope-freeze", "aria-pressed": "false", text: t("scope.freeze") });

  const levelIn = el("input", { type: "range", "aria-label": t("scope.triggerLevel") });
  const levelOut = el("output", { class: "scope-out" });
  const persistIn = el("input", { type: "range", min: "0", max: "1", step: "0.01", "aria-label": t("scope.persistence") });
  persistIn.value = String(cfg.persistence);
  const persistOut = el("output", { class: "scope-out" });
  const peakIn = el("input", { type: "checkbox", "aria-label": t("scope.peakEnvelope") });
  peakIn.checked = !!cfg.peakHold;

  const readF = el("span", { class: "scope-read-val", text: "—" });
  const readV = el("span", { class: "scope-read-val", text: "—" });
  const readR = el("span", { class: "scope-read-val", text: "—" });
  const readTrig = el("span", { class: "scope-read-val", text: "—" });
  const readout = el("div", { class: "scope-readout" }, [
    el("span", {}, [document.createTextNode("f "), readF]),
    el("span", {}, [document.createTextNode("Vpp "), readV]),
    el("span", {}, [document.createTextNode("RMS "), readR]),
    el("span", {}, [document.createTextNode("Trig "), readTrig]),
  ]);
  const clampNote = el("p", { class: "scope-clamp", hidden: "" });
  const note = el("p", {
    class: "scope-note",
    text: t("scope.note", { h: H_DIVS, v: V_DIVS }),
  });

  const timeField = field(t("scope.timeDiv"), timeSel);
  const gainField = field(t("scope.gain"), gainSel);
  const triggerField = field(t("scope.trigger"), modeSel);
  const levelLabel = el("span", { text: t("scope.level") });
  const persistLabel = el("span", { text: t("scope.persist") });
  const peakLabel = el("span", { text: t("scope.peakHold") });

  const root = el("div", { class: "scope-controls", hidden: "", id: "scope-controls" }, [
    el("div", { class: "scope-row scope-row-main" }, [
      timeField,
      gainField,
      triggerField,
      freezeBtn,
    ]),
    el("label", { class: "scope-slider" }, [levelLabel, levelIn, levelOut]),
    el("div", { class: "scope-row scope-row-persist" }, [
      el("label", { class: "scope-slider" }, [persistLabel, persistIn, persistOut]),
      el("label", { class: "scope-check" }, [peakIn, peakLabel]),
    ]),
    readout,
    clampNote,
    note,
  ]);
  canvas.after(root);

  function persist() {
    const { timeDivMs, gain, triggerMode, level, persistence, peakHold } = host.scope.config;
    saveSettings({ scope: { timeDivMs, gain, triggerMode, level, persistence, peakHold } });
  }

  function syncLevelRange() {
    const half = (V_DIVS / 2) * unitsPerDiv(host.scope.config.gain);
    const step = unitsPerDiv(host.scope.config.gain) / 50;
    levelIn.min = String(-half);
    levelIn.max = String(half);
    levelIn.step = String(step);
    const level = clamp(host.scope.config.level, -half, half);
    host.scope.setConfig({ level });
    levelIn.value = String(level);
    levelOut.textContent = formatNumber(level, 2);
  }

  function syncPersistLabel() {
    persistOut.textContent = host.scope.config.persistence > 0 ? `${Math.round(host.scope.config.persistence * 100)}%` : t("scope.persistOff");
  }

  timeSel.addEventListener("change", () => {
    host.scope.setConfig({ timeDivMs: Number(timeSel.value) });
    persist();
  });
  gainSel.addEventListener("change", () => {
    host.scope.setConfig({ gain: Number(gainSel.value) });
    syncLevelRange();
    persist();
  });
  modeSel.addEventListener("change", () => {
    host.scope.setConfig({ triggerMode: modeSel.value });
    persist();
  });
  levelIn.addEventListener("input", () => {
    host.scope.setConfig({ level: Number(levelIn.value) });
    levelOut.textContent = formatNumber(Number(levelIn.value), 2);
    persist();
  });
  persistIn.addEventListener("input", () => {
    host.scope.setConfig({ persistence: Number(persistIn.value) });
    syncPersistLabel();
    persist();
  });
  peakIn.addEventListener("change", () => {
    host.scope.setConfig({ peakHold: peakIn.checked });
    if (peakIn.checked) host.scope.resetPeak();
    persist();
  });
  freezeBtn.addEventListener("click", () => {
    const on = !host.scope.frozen;
    host.scope.setFrozen(on);
    freezeBtn.setAttribute("aria-pressed", on ? "true" : "false");
    freezeBtn.textContent = on ? t("scope.run") : t("scope.freeze");
  });

  host.scope.onUpdate = (s) => {
    readF.textContent = s.hz == null ? "—" : formatFrequency(s.hz);
    readF.title = s.periodMs == null ? "" : t("scope.period", { ms: formatNumber(s.periodMs, 3) });
    readV.textContent = `${s.vpp.toFixed(3)} u`;
    readR.textContent = `${s.rms.toFixed(3)} u`;
    readTrig.textContent = t(TRIG_KEYS[s.trigLabel] || "scope.free");
    if (s.clamped) {
      clampNote.hidden = false;
      clampNote.textContent = t("scope.clamp", {
        requested: formatTimeDiv(s.requestedMs),
        n: s.bufferLength,
        rate: Math.round(s.sampleRate),
        shown: formatTimeDiv(s.timeDivMs),
      });
    } else {
      clampNote.hidden = true;
    }
  };

  function applyMode() {
    const on = vizSelect.value === "oscilloscope";
    root.hidden = !on;
    stage.classList.toggle("scope-on", on);
    if (!on && host.scope.frozen) {
      host.scope.setFrozen(false);
      freezeBtn.setAttribute("aria-pressed", "false");
      freezeBtn.textContent = t("scope.freeze");
    }
  }

  function relabel() {
    timeField.querySelector("span").textContent = t("scope.timeDiv");
    gainField.querySelector("span").textContent = t("scope.gain");
    triggerField.querySelector("span").textContent = t("scope.trigger");
    [...modeSel.options].forEach((opt) => {
      opt.textContent = t(MODE_KEYS[opt.value]);
    });
    freezeBtn.textContent = host.scope.frozen ? t("scope.run") : t("scope.freeze");
    levelIn.setAttribute("aria-label", t("scope.triggerLevel"));
    persistIn.setAttribute("aria-label", t("scope.persistence"));
    peakIn.setAttribute("aria-label", t("scope.peakEnvelope"));
    levelLabel.textContent = t("scope.level");
    persistLabel.textContent = t("scope.persist");
    peakLabel.textContent = t("scope.peakHold");
    note.textContent = t("scope.note", { h: H_DIVS, v: V_DIVS });
    syncPersistLabel();
    if (host.scope.status) host.scope.onUpdate?.(host.scope.status);
  }

  vizSelect.addEventListener("change", applyMode);
  onLangChange(relabel);
  syncLevelRange();
  syncPersistLabel();
  applyMode();
}
