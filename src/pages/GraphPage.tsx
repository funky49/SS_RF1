import { useEffect, useRef, useState } from "react";
import { BandZoom } from "../components/BandZoom";
import { ScopeControls } from "../components/ScopeControls";
import { ZoomPicker } from "../components/ZoomPicker";
import { ZoomSprite } from "../components/ZoomSprite";
import {
  ALL_BAND_KEY,
  DEFAULT_VIZ,
  DEFAULT_ZOOM,
  VIZ_MODES,
  ZOOM_PRESETS,
  type VizMode,
  type ZoomPreset,
} from "../config";
import { onThemeChange } from "../utils/theme";
import { loadSettings, saveSettings } from "../utils/storage";
import { attachSpectrumGestures } from "../utils/spectrumZoom";
import { viz } from "../utils/runtime";
import { useLang, useT } from "../utils/useI18n";

function isVizMode(value: string): value is VizMode {
  return (VIZ_MODES as readonly string[]).includes(value);
}

function isZoomPreset(value: string): value is ZoomPreset {
  return (ZOOM_PRESETS as readonly string[]).includes(value);
}

const VIZ_KEYS: Record<VizMode, string> = {
  waveform: "graph.waveform",
  oscilloscope: "graph.oscilloscope",
  fft: "graph.fft",
  spectrogram: "graph.spectrogram",
  circular: "graph.circular",
  waterfall: "graph.waterfall",
};

export function GraphPage({ hidden, ready }: { hidden: boolean; ready: boolean }) {
  const t = useT();
  const lang = useLang();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<VizMode>(DEFAULT_VIZ);
  const [zoom, setZoom] = useState<string>(DEFAULT_ZOOM);
  const [activeBand, setActiveBand] = useState(ALL_BAND_KEY);
  const [fullscreen, setFullscreen] = useState(false);
  const [themeTick, setThemeTick] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    viz.attach(canvas);
    viz.onActiveBandChange = (key) => setActiveBand(key);
    const detach = attachSpectrumGestures(canvas, viz);
    return () => {
      viz.onActiveBandChange = null;
      detach();
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const settings = loadSettings();
    const nextMode = isVizMode(settings.viz) ? settings.viz : DEFAULT_VIZ;
    const nextZoom = isZoomPreset(settings.zoom) ? settings.zoom : DEFAULT_ZOOM;
    viz.setMode(nextMode);
    viz.setZoom(nextZoom);
    setMode(nextMode);
    setZoom(nextZoom);
    setActiveBand(viz.activeBand);
  }, [ready]);

  useEffect(() => {
    const off = onThemeChange(() => {
      viz.onThemeChanged();
      setThemeTick((n) => n + 1);
    });
    return () => {
      off();
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("stage-fullscreen", fullscreen);
    return () => document.documentElement.classList.remove("stage-fullscreen");
  }, [fullscreen]);

  useEffect(() => {
    const onFs = () => {
      if (!document.fullscreenElement) setFullscreen(false);
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape" && fullscreen && !document.fullscreenElement) setFullscreen(false);
    };
    document.addEventListener("fullscreenchange", onFs);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", onFs);
      document.removeEventListener("keydown", onKey);
    };
  }, [fullscreen]);

  function onModeChange(next: string) {
    if (!isVizMode(next)) return;
    viz.setMode(next);
    setMode(next);
    void saveSettings({ viz: next });
  }

  function onZoomChange(next: ZoomPreset) {
    viz.setZoom(next, true);
    setZoom(next);
    setActiveBand(viz.activeBand);
    void saveSettings({ zoom: next });
  }

  async function toggleFullscreen() {
    const stage = stageRef.current;
    const entering = !fullscreen;
    setFullscreen(entering);
    if (!stage) return;
    try {
      if (entering && stage.requestFullscreen) await stage.requestFullscreen();
      else if (!entering && document.fullscreenElement) await document.exitFullscreen();
    } catch {
      /* CSS fullscreen still applies */
    }
  }

  const freqAxis = mode !== "waveform" && mode !== "oscilloscope";
  const scopeOn = mode === "oscilloscope";
  const stageClass = [
    "graph-stage",
    fullscreen ? "fullscreen" : "",
    scopeOn ? "scope-on" : "",
  ].filter(Boolean).join(" ");

  return (
    <section id="panel-graph" className="panel" role="tabpanel" hidden={hidden}>
      <ZoomSprite />
      <div id="graph-stage" className={stageClass} ref={stageRef}>
        <BandZoom host={viz} activeBand={activeBand} themeTick={themeTick} langTick={lang} zoom={zoom} />
        <div className="graph-plot">
          <p className="brand-name graph-brand">SpectraSeer</p>
          <canvas
            id="viz-canvas"
            ref={canvasRef}
            width={900}
            height={480}
            aria-label={t("graph.visualizer")}
            data-mode={mode}
          />
        </div>
        <ScopeControls host={viz} visible={scopeOn} />
        <div className="graph-controls">
          <div className="graph-toolbar">
            <label>
              <span>{t("graph.view")}</span>
              <select id="viz-select" value={mode} onChange={(ev) => onModeChange(ev.target.value)}>
                {VIZ_MODES.map((item) => (
                  <option key={item} value={item}>{t(VIZ_KEYS[item])}</option>
                ))}
              </select>
            </label>
            <ZoomPicker value={zoom} disabled={!freqAxis} onChange={onZoomChange} />
            <button id="btn-fullscreen" className="btn btn-ghost" type="button" onClick={() => { void toggleFullscreen(); }}>
              {fullscreen ? t("graph.exitFull") : t("graph.fullscreen")}
            </button>
            <button id="btn-graph-peak-reset" className="btn btn-ghost" type="button" onClick={() => viz.resetPeak()}>
              {t("graph.resetHold")}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
