import { loadSettings, saveSettings } from "./storage.js";
import {
  DEFAULT_XY_DELAY_MS,
  XY_DELAY_MS_MIN,
  XY_DELAY_MS_MAX,
} from "./viz-extras.js";
import { AXIS_FREE_MODES } from "./visualizers.js";

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "text") node.textContent = v;
    else node.setAttribute(k, v);
  }
  for (const c of children) node.appendChild(c);
  return node;
}

/**
 * Control strip for GRAPH extras: XY delay/phosphor/mirror, ghost trail, scope mirror.
 * Shown under the canvas; sections toggle with the active view.
 */
export function initVizExtrasUI({ host, vizSelect, stage, canvas, bandZoom }) {
  const saved = loadSettings().vizExtras || {};
  const cfg = {
    xyDelayMs: Number.isFinite(saved.xyDelayMs) ? saved.xyDelayMs : DEFAULT_XY_DELAY_MS,
    xyPhosphor: saved.xyPhosphor !== false,
    xyMirror: !!saved.xyMirror,
    ghostTrail: Number.isFinite(saved.ghostTrail) ? saved.ghostTrail : 0,
    mirrorScope: !!saved.mirrorScope,
  };
  host.setExtras(cfg);

  const delayIn = el("input", {
    type: "range",
    min: String(XY_DELAY_MS_MIN),
    max: String(XY_DELAY_MS_MAX),
    step: "0.1",
    "aria-label": "XY delay",
  });
  delayIn.value = String(cfg.xyDelayMs);
  const delayOut = el("output", { class: "scope-out", text: `${cfg.xyDelayMs.toFixed(1)} ms` });

  const phosphorIn = el("input", { type: "checkbox", "aria-label": "XY phosphor trail" });
  phosphorIn.checked = cfg.xyPhosphor;
  const mirrorXyIn = el("input", { type: "checkbox", "aria-label": "XY mirrored dual-trace" });
  mirrorXyIn.checked = cfg.xyMirror;

  const ghostIn = el("input", {
    type: "range",
    min: "0",
    max: "1",
    step: "0.01",
    "aria-label": "Ghost trail",
  });
  ghostIn.value = String(cfg.ghostTrail);
  const ghostOut = el("output", {
    class: "scope-out",
    text: cfg.ghostTrail > 0 ? `${Math.round(cfg.ghostTrail * 100)}%` : "off",
  });

  const mirrorScopeIn = el("input", { type: "checkbox", "aria-label": "Scope mirrored dual-trace" });
  mirrorScopeIn.checked = cfg.mirrorScope;

  const xyBlock = el("div", { class: "viz-extra-block", "data-for": "xy" }, [
    el("label", { class: "scope-slider" }, [el("span", { text: "Delay" }), delayIn, delayOut]),
    el("div", { class: "scope-row scope-row-persist" }, [
      el("label", { class: "scope-check" }, [phosphorIn, el("span", { text: "Phosphor" })]),
      el("label", { class: "scope-check" }, [mirrorXyIn, el("span", { text: "Mirror" })]),
    ]),
  ]);

  const ghostBlock = el("div", { class: "viz-extra-block", "data-for": "ghost" }, [
    el("label", { class: "scope-slider" }, [el("span", { text: "Ghost" }), ghostIn, ghostOut]),
    el("p", {
      class: "scope-note",
      text: "Long-exposure trail on FFT, radial, vectors, particles (and XY has its own phosphor).",
    }),
  ]);

  const scopeMirrorBlock = el("div", { class: "viz-extra-block", "data-for": "oscilloscope" }, [
    el("label", { class: "scope-check" }, [mirrorScopeIn, el("span", { text: "Mirrored dual-trace" })]),
  ]);

  const root = el("div", { class: "viz-extras-controls", hidden: "", id: "viz-extras-controls" }, [
    xyBlock,
    ghostBlock,
    scopeMirrorBlock,
  ]);
  canvas.after(root);

  function persist() {
    saveSettings({
      vizExtras: {
        xyDelayMs: host.extras.xyDelayMs,
        xyPhosphor: host.extras.xyPhosphor,
        xyMirror: host.extras.xyMirror,
        ghostTrail: host.extras.ghostTrail,
        mirrorScope: host.extras.mirrorScope,
      },
    });
  }

  delayIn.addEventListener("input", () => {
    const v = Number(delayIn.value);
    host.setExtras({ xyDelayMs: v });
    delayOut.textContent = `${v.toFixed(1)} ms`;
    persist();
  });
  phosphorIn.addEventListener("change", () => {
    host.setExtras({ xyPhosphor: phosphorIn.checked });
    persist();
  });
  mirrorXyIn.addEventListener("change", () => {
    host.setExtras({ xyMirror: mirrorXyIn.checked });
    persist();
  });
  ghostIn.addEventListener("input", () => {
    const v = Number(ghostIn.value);
    host.setExtras({ ghostTrail: v });
    ghostOut.textContent = v > 0 ? `${Math.round(v * 100)}%` : "off";
    persist();
  });
  mirrorScopeIn.addEventListener("change", () => {
    host.setExtras({ mirrorScope: mirrorScopeIn.checked });
    persist();
  });

  const GHOST_VIEWS = new Set(["fft", "circular", "vectors", "particles", "xy"]);

  function applyMode() {
    const mode = vizSelect.value;
    const showXy = mode === "xy";
    const showGhost = GHOST_VIEWS.has(mode);
    const showScopeMirror = mode === "oscilloscope";
    xyBlock.hidden = !showXy;
    ghostBlock.hidden = !showGhost;
    scopeMirrorBlock.hidden = !showScopeMirror;
    const any = showXy || showGhost || showScopeMirror;
    root.hidden = !any;
    stage.classList.toggle("extras-on", any);
    stage.classList.toggle("axis-free", AXIS_FREE_MODES.has(mode));
    if (bandZoom) bandZoom.hidden = AXIS_FREE_MODES.has(mode);
  }

  vizSelect.addEventListener("change", applyMode);
  applyMode();
}
