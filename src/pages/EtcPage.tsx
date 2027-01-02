import { useEffect, useLayoutEffect, useState } from "react";
import { AircraftDetector } from "../components/AircraftDetector";
import { MosquitoDetector } from "../components/MosquitoDetector";
import { SettingsPanel } from "../components/SettingsPanel";
import { ToolBpm } from "../components/ToolBpm";
import { ToolDose } from "../components/ToolDose";
import { ToolFlashbang } from "../components/ToolFlashbang";
import { ToolInfo } from "../components/ToolInfo";
import { ToolLeak } from "../components/ToolLeak";
import { ToolNav } from "../components/ToolNav";
import { ToolPeriodicity } from "../components/ToolPeriodicity";
import { ToolPitch } from "../components/ToolPitch";
import { ToolRoom } from "../components/ToolRoom";
import { ToolRpm } from "../components/ToolRpm";
import { ToolSounds } from "../components/ToolSounds";
import { DEFAULT_TOOL, type ToolId } from "../config";
import { toys } from "../utils/runtime";
import { isToolId } from "../utils/toys";
import { loadSettings, saveSettings } from "../utils/storage";
import { onUnitsChange } from "../utils/units";
import { useLang } from "../utils/useI18n";

export function EtcPage({ hidden, ready }: { hidden: boolean; ready: boolean }) {
  const lang = useLang();
  const [tool, setTool] = useState(DEFAULT_TOOL);
  const [unitsTick, setUnitsTick] = useState(0);

  useEffect(() => {
    if (!ready) return;
    const saved = loadSettings().tool;
    const next = isToolId(saved) ? saved : DEFAULT_TOOL;
    toys.selectTool(next);
    setTool(next);
  }, [ready]);

  useLayoutEffect(() => {
    toys.updateDeviceInfo();
    toys.syncUnits();
    toys.onLangChange();
  }, [lang, unitsTick, tool, hidden]);

  useEffect(() => {
    const off = onUnitsChange(() => setUnitsTick((n) => n + 1));
    return () => {
      off();
    };
  }, []);

  function onSelect(id: ToolId) {
    const next = toys.selectTool(id);
    setTool(next);
    void saveSettings({ tool: next });
  }

  return (
    <section id="panel-toys" className="panel" role="tabpanel" hidden={hidden}>
      <div className="toys-layout">
        <ToolNav tool={tool} onSelect={onSelect} />
        <div className="toy-panels">
          <ToolInfo hidden={tool !== "info"} />
          <ToolSounds hidden={tool !== "sounds"} />
          <ToolFlashbang hidden={tool !== "flashbang"} unitsTick={unitsTick} />
          <ToolRoom hidden={tool !== "room"} />
          <ToolRpm hidden={tool !== "rpm"} />
          <ToolDose hidden={tool !== "dose"} />
          <ToolPitch hidden={tool !== "pitch"} />
          <MosquitoDetector hidden={tool !== "mosquito"} />
          <AircraftDetector hidden={tool !== "aircraft"} />
          <ToolLeak hidden={tool !== "leak"} />
          <ToolBpm hidden={tool !== "bpm"} />
          <ToolPeriodicity hidden={tool !== "periodicity"} />
        </div>
      </div>
      <SettingsPanel />
    </section>
  );
}
