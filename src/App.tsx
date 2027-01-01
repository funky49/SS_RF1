import { useEffect, useRef, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { TopBar, type MicUiState } from "./components/TopBar";
import { Splash } from "./components/Splash";
import { TabBar } from "./components/TabBar";
import type { MicOption } from "./components/MicPicker";
import { DEFAULT_TAB, INFO_REFRESH_MS, SPLASH_MS, TABS } from "./config";
import { DataPage } from "./pages/DataPage";
import { EtcPage } from "./pages/EtcPage";
import { GraphPage } from "./pages/GraphPage";
import { micUnavailableReason } from "./utils/audioEngine";
import { hydrateShell } from "./utils/boot";
import { clearData, micErrorText, renderHum, updateData, updateHum } from "./utils/dataReadouts";
import { t } from "./utils/i18n";
import { engine, humTracker, resetHolds, resetLiveState, toys, viz } from "./utils/runtime";
import { drawStripWave } from "./utils/stripWave";
import { loadSettings, saveSettings } from "./utils/storage";
import { useLang, useT } from "./utils/useI18n";

function isTabPath(value: string): value is (typeof TABS)[number] {
  return (TABS as readonly string[]).includes(value);
}

function TabSync({ ready }: { ready: boolean }) {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!ready) return;
    const path = location.pathname.replace(/^\//, "");
    if (!path) {
      navigate(`/${loadSettings().tab || DEFAULT_TAB}`, { replace: true });
      return;
    }
    if (isTabPath(path) && loadSettings().tab !== path) {
      void saveSettings({ tab: path });
    }
  }, [location.pathname, navigate, ready]);

  return null;
}

function toMicOptions(devices: MediaDeviceInfo[]): MicOption[] {
  return devices.map((device) => ({ deviceId: device.deviceId, label: device.label }));
}

export default function App() {
  const tUi = useT();
  const lang = useLang();
  const location = useLocation();
  const [ready, setReady] = useState(false);
  const [splashHidden, setSplashHidden] = useState(false);
  const [micState, setMicState] = useState<MicUiState>("off");
  const [micError, setMicError] = useState("");
  const [secureWarning, setSecureWarning] = useState("");
  const [devices, setDevices] = useState<MicOption[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const lastHumAt = useRef(0);
  const lastInfoAt = useRef(0);
  const dataWasLive = useRef(false);

  const path = location.pathname.replace(/^\//, "");
  const tab = isTabPath(path) ? path : DEFAULT_TAB;

  useEffect(() => {
    let cancelled = false;
    hydrateShell()
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) {
          setReady(true);
          setSelectedId(loadSettings().deviceId || "");
          setSecureWarning(micUnavailableReason());
        }
      });
    const timer = window.setTimeout(() => setSplashHidden(true), SPLASH_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    setSecureWarning(micUnavailableReason());
    if (!engine.active) {
      clearData();
    } else {
      renderHum(humTracker.last);
    }
  }, [lang]);

  useEffect(() => {
    engine.onDeviceChange = (next, id) => {
      setDevices(toMicOptions(next));
      setSelectedId(id);
      void saveSettings({ deviceId: id });
    };
    engine.onStreamEnded = () => {
      void engine.stop().then(() => {
        setMicState("off");
        setMicError(t("mic.stopped"));
        clearData();
        toys.updateDeviceInfo();
      });
    };
    return () => {
      engine.onDeviceChange = null;
      engine.onStreamEnded = null;
    };
  }, [lang]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) void engine.suspendWhileHidden();
      else void engine.resumeIfSuspended();
    };
    const onPointer = () => {
      void engine.resumeIfSuspended();
    };
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("pointerdown", onPointer, { capture: true, passive: true });
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("pointerdown", onPointer, { capture: true });
    };
  }, []);

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const frame = engine.active ? engine.pull() : null;
      const strip = document.getElementById("strip-wave") as HTMLCanvasElement | null;
      if (strip) drawStripWave(strip, frame?.time || null);
      const dataPanel = document.getElementById("panel-data");
      if (dataPanel && !dataPanel.hidden) {
        if (frame || dataWasLive.current) updateData(frame);
        dataWasLive.current = !!frame;
        if (frame) lastHumAt.current = updateHum(performance.now(), lastHumAt.current);
      }
      const graphPanel = document.getElementById("panel-graph");
      if (graphPanel && !graphPanel.hidden) {
        viz.draw(frame ? engine.pullSpectrum(frame, viz.desiredFftSize(frame.sampleRate)) : null);
      }
      toys.tick(frame);
      if (frame && performance.now() - lastInfoAt.current > INFO_REFRESH_MS && toys.isToolVisible("info")) {
        toys.updateDeviceInfo();
        lastInfoAt.current = performance.now();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    (window as Window & { SoundSeer?: unknown }).SoundSeer = {
      engine,
      viz,
      toys,
      settings: () => loadSettings(),
    };
  }, []);

  async function enableMic() {
    try {
      setMicState("starting");
      setMicError("");
      await engine.start(loadSettings().deviceId || "");
      setMicState("on");
      setMicError("");
      resetLiveState();
      lastHumAt.current = 0;
      toys.updateDeviceInfo();
    } catch (err) {
      if (!micUnavailableReason()) {
        const name = err && typeof err === "object" && "name" in err ? String((err as { name?: string }).name || "") : "";
        const message = err && typeof err === "object" && "message" in err ? String((err as { message?: string }).message || "") : "";
        console.warn("Mic start failed:", name, message);
      }
      await engine.stop().catch(() => {});
      setMicState("blocked");
      setMicError(micErrorText(err));
    }
  }

  async function onMicClick() {
    if (engine.active) {
      await engine.stop();
      setMicState("off");
      clearData();
      toys.updateDeviceInfo();
      return;
    }
    await enableMic();
  }

  async function onMicChange(id: string) {
    setSelectedId(id);
    void saveSettings({ deviceId: id });
    if (engine.active) await engine.switchDevice(id);
  }

  async function onRescan() {
    if (micUnavailableReason()) {
      setDevices([]);
      setSelectedId("");
      return;
    }
    if (!engine.active) {
      try {
        await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch {
        /* labels may stay empty */
      }
    }
    const listed = await engine.listMics();
    const saved = loadSettings().deviceId;
    const best = listed.some((device) => device.deviceId === saved) ? saved : engine.pickBestDevice(listed);
    setDevices(toMicOptions(listed));
    setSelectedId(best);
  }

  function onResetPeak() {
    resetHolds();
  }

  const micLabel =
    micState === "starting" ? tUi("mic.starting")
      : micState === "on" ? tUi("mic.on")
        : micState === "blocked" ? tUi("mic.blocked")
          : tUi("mic.enable");

  const micPlaceholder = devices.length ? "" : engine.active ? tUi("mic.none") : tUi("mic.default");

  return (
    <>
      <Splash hidden={splashHidden} />
      <div id="app" className={ready ? "app" : "app hidden"}>
        <TopBar
          showStrip={tab !== "graph"}
          secureWarning={secureWarning}
          micError={micError}
        />
        <TabBar />
        <main className="panels">
          <TabSync ready={ready} />
          {ready && !path ? <Navigate to={`/${loadSettings().tab || DEFAULT_TAB}`} replace /> : null}
          {ready && path && !isTabPath(path) ? <Navigate to={`/${DEFAULT_TAB}`} replace /> : null}
          <DataPage
            hidden={tab !== "data"}
            ready={ready}
            devices={devices}
            selectedId={selectedId}
            micPlaceholder={micPlaceholder}
            onMicChange={(id) => { void onMicChange(id); }}
            onRescan={() => { void onRescan(); }}
            onResetPeak={onResetPeak}
          />
          <GraphPage hidden={tab !== "graph"} ready={ready} />
          <EtcPage hidden={tab !== "toys"} ready={ready} />
        </main>
        <div className={micState === "on" ? "mic-bar mic-bar-on" : "mic-bar"}>
          <button
            id="btn-mic"
            className="btn btn-mic"
            type="button"
            aria-pressed={micState === "on" ? "true" : "false"}
            disabled={micState === "starting"}
            onClick={() => { void onMicClick(); }}
          >
            {micLabel}
          </button>
        </div>
      </div>
    </>
  );
}
