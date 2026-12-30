import { useEffect, useState } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { Splash } from "./components/Splash";
import { TabBar } from "./components/TabBar";
import { DEFAULT_TAB, SPLASH_MS, TABS } from "./config";
import { DataPage } from "./pages/DataPage";
import { EtcPage } from "./pages/EtcPage";
import { GraphPage } from "./pages/GraphPage";
import { hydrateShell } from "./utils/boot";
import { loadSettings, saveSettings } from "./utils/storage";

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

export default function App() {
  const [ready, setReady] = useState(false);
  const [splashHidden, setSplashHidden] = useState(false);

  useEffect(() => {
    let cancelled = false;
    hydrateShell()
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    const timer = window.setTimeout(() => setSplashHidden(true), SPLASH_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <>
      <Splash hidden={splashHidden} />
      <div id="app" className={ready ? "app" : "app hidden"}>
        <header className="topbar">
          <div className="brand">
            <span className="brand-name">SpectraSeer</span>
          </div>
        </header>
        <TabBar />
        <main className="panels">
          <TabSync ready={ready} />
          <Routes>
            <Route path="/" element={ready ? <Navigate to={`/${loadSettings().tab || DEFAULT_TAB}`} replace /> : null} />
            <Route path="/data" element={<DataPage />} />
            <Route path="/graph" element={<GraphPage />} />
            <Route path="/toys" element={<EtcPage />} />
            <Route path="*" element={ready ? <Navigate to={`/${DEFAULT_TAB}`} replace /> : null} />
          </Routes>
        </main>
      </div>
    </>
  );
}
