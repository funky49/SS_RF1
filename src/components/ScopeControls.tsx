import { useEffect, useState } from "react";
import {
  GAINS,
  H_DIVS,
  SCOPE_DEFAULTS,
  TIME_DIVS_MS,
  TRIGGER_MODES,
  V_DIVS,
  type TriggerMode,
} from "../config";
import {
  clamp,
  formatFrequency,
  formatNumber,
  formatTimeDiv,
  unitsPerDiv,
  type ScopeConfig,
  type ScopeStatus,
} from "../utils/scope";
import { loadSettings, saveSettings } from "../utils/storage";
import { useT } from "../utils/useI18n";
import type { VisualizerHost } from "../utils/visualizers";

const MODE_KEYS: Record<TriggerMode, string> = { auto: "scope.auto", normal: "scope.normal", off: "scope.off" };
const TRIG_KEYS: Record<string, string> = {
  STOP: "scope.stop",
  "TRIG'D": "scope.trigd",
  WAIT: "scope.wait",
  AUTO: "scope.autoTrig",
  FREE: "scope.free",
};

function readScopeConfig(): ScopeConfig {
  const saved = (loadSettings().scope || {}) as Partial<ScopeConfig>;
  const cfg: ScopeConfig = { ...SCOPE_DEFAULTS, ...saved };
  if (!(TIME_DIVS_MS as readonly number[]).includes(cfg.timeDivMs)) cfg.timeDivMs = SCOPE_DEFAULTS.timeDivMs;
  if (!(GAINS as readonly number[]).includes(cfg.gain)) cfg.gain = SCOPE_DEFAULTS.gain;
  if (!(TRIGGER_MODES as readonly string[]).includes(cfg.triggerMode)) cfg.triggerMode = SCOPE_DEFAULTS.triggerMode;
  return cfg;
}

function persistScope(cfg: ScopeConfig) {
  const { timeDivMs, gain, triggerMode, level, persistence, peakHold } = cfg;
  void saveSettings({ scope: { timeDivMs, gain, triggerMode, level, persistence, peakHold } });
}

export function ScopeControls({ host, visible }: { host: VisualizerHost; visible: boolean }) {
  const t = useT();
  const [cfg, setCfg] = useState<ScopeConfig>(SCOPE_DEFAULTS);

  useEffect(() => {
    const next = readScopeConfig();
    host.scope.setConfig(next);
    setCfg(next);
  }, [host]);
  const [frozen, setFrozen] = useState(false);
  const [status, setStatus] = useState<ScopeStatus | null>(null);

  useEffect(() => {
    host.scope.onUpdate = (next) => setStatus(next);
    return () => {
      host.scope.onUpdate = null;
    };
  }, [host]);

  useEffect(() => {
    if (!visible && host.scope.frozen) {
      host.scope.setFrozen(false);
      setFrozen(false);
    }
  }, [host, visible]);

  function apply(partial: Partial<ScopeConfig>) {
    host.scope.setConfig(partial);
    const next = { ...host.scope.config };
    setCfg(next);
    persistScope(next);
  }

  const half = (V_DIVS / 2) * unitsPerDiv(cfg.gain);
  const step = unitsPerDiv(cfg.gain) / 50;
  const level = clamp(cfg.level, -half, half);

  return (
    <div className="scope-controls" hidden={!visible} id="scope-controls">
      <div className="scope-row scope-row-main">
        <label className="scope-field">
          <span>{t("scope.timeDiv")}</span>
          <select value={cfg.timeDivMs} onChange={(ev) => apply({ timeDivMs: Number(ev.target.value) })}>
            {TIME_DIVS_MS.map((ms) => (
              <option key={ms} value={ms}>{`${ms} ms`}</option>
            ))}
          </select>
        </label>
        <label className="scope-field">
          <span>{t("scope.gain")}</span>
          <select
            value={cfg.gain}
            onChange={(ev) => {
              const gain = Number(ev.target.value);
              const nextHalf = (V_DIVS / 2) * unitsPerDiv(gain);
              apply({ gain, level: clamp(host.scope.config.level, -nextHalf, nextHalf) });
            }}
          >
            {GAINS.map((g) => (
              <option key={g} value={g}>{`x${g}`}</option>
            ))}
          </select>
        </label>
        <label className="scope-field">
          <span>{t("scope.trigger")}</span>
          <select value={cfg.triggerMode} onChange={(ev) => apply({ triggerMode: ev.target.value })}>
            {TRIGGER_MODES.map((mode) => (
              <option key={mode} value={mode}>{t(MODE_KEYS[mode])}</option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="btn scope-freeze"
          aria-pressed={frozen ? "true" : "false"}
          onClick={() => {
            const on = !host.scope.frozen;
            host.scope.setFrozen(on);
            setFrozen(on);
          }}
        >
          {frozen ? t("scope.run") : t("scope.freeze")}
        </button>
      </div>
      <label className="scope-slider">
        <span>{t("scope.level")}</span>
        <input
          type="range"
          min={-half}
          max={half}
          step={step}
          value={level}
          aria-label={t("scope.triggerLevel")}
          onChange={(ev) => apply({ level: Number(ev.target.value) })}
        />
        <output className="scope-out">{formatNumber(level, 2)}</output>
      </label>
      <div className="scope-row scope-row-persist">
        <label className="scope-slider">
          <span>{t("scope.persist")}</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={cfg.persistence}
            aria-label={t("scope.persistence")}
            onChange={(ev) => apply({ persistence: Number(ev.target.value) })}
          />
          <output className="scope-out">{cfg.persistence > 0 ? `${Math.round(cfg.persistence * 100)}%` : t("scope.persistOff")}</output>
        </label>
        <label className="scope-check">
          <input
            type="checkbox"
            checked={cfg.peakHold}
            aria-label={t("scope.peakEnvelope")}
            onChange={(ev) => {
              apply({ peakHold: ev.target.checked });
              if (ev.target.checked) host.scope.resetPeak();
            }}
          />
          <span>{t("scope.peakHold")}</span>
        </label>
      </div>
      <div className="scope-readout">
        <span>
          f <span className="scope-read-val" title={status?.periodMs == null ? "" : t("scope.period", { ms: formatNumber(status.periodMs, 3) })}>{status?.hz == null ? "—" : formatFrequency(status.hz)}</span>
        </span>
        <span>
          Vpp <span className="scope-read-val">{status ? `${status.vpp.toFixed(3)} u` : "—"}</span>
        </span>
        <span>
          RMS <span className="scope-read-val">{status ? `${status.rms.toFixed(3)} u` : "—"}</span>
        </span>
        <span>
          Trig <span className="scope-read-val">{status ? t(TRIG_KEYS[status.trigLabel] || "scope.free") : "—"}</span>
        </span>
      </div>
      {status?.clamped ? (
        <p className="scope-clamp">
          {t("scope.clamp", {
            requested: formatTimeDiv(status.requestedMs),
            n: status.bufferLength,
            rate: Math.round(status.sampleRate),
            shown: formatTimeDiv(status.timeDivMs),
          })}
        </p>
      ) : null}
      <p className="scope-note">{t("scope.note", { h: H_DIVS, v: V_DIVS })}</p>
    </div>
  );
}
