import { TOYLAB_IDS, TOOLS_IDS, type ToolId } from "../config";
import { useT } from "../utils/useI18n";

const TOOL_KEYS: Record<ToolId, string> = {
  info: "tools.info",
  sounds: "tools.sounds",
  flashbang: "tools.flashbang",
  room: "tools.room",
  rpm: "tools.rpm",
  dose: "tools.dose",
  pitch: "tools.pitch",
  mosquito: "tools.mosquito",
  aircraft: "tools.aircraft",
  leak: "tools.leak",
  bpm: "tools.bpm",
  periodicity: "tools.periodicity",
};

export function ToolNav({ tool, onSelect }: { tool: string; onSelect: (id: ToolId) => void }) {
  const t = useT();
  return (
    <aside className="toys-nav">
      <h2>{t("tools.title")}</h2>
      {TOOLS_IDS.map((id) => (
        <button
          key={id}
          className={tool === id ? "toy-btn active" : "toy-btn"}
          data-tool={id}
          type="button"
          onClick={() => onSelect(id)}
        >
          {t(TOOL_KEYS[id])}
        </button>
      ))}
      <h2>{t("tools.toylab")}</h2>
      {TOYLAB_IDS.map((id) => (
        <button
          key={id}
          className={tool === id ? "toy-btn active" : "toy-btn"}
          data-tool={id}
          type="button"
          onClick={() => onSelect(id)}
        >
          {t(TOOL_KEYS[id])}
        </button>
      ))}
    </aside>
  );
}
