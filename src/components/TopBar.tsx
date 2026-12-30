import { StripWave } from "./StripWave";

export type MicUiState = "off" | "on" | "blocked" | "starting";

type TopBarProps = {
  micState: MicUiState;
  micLabel: string;
  secureWarning: string;
  micError: string;
  onMicClick: () => void;
};

export function TopBar({ micState, micLabel, secureWarning, micError, onMicClick }: TopBarProps) {
  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand-name">SpectraSeer</span>
        <button
          id="btn-mic"
          className="btn btn-mic"
          type="button"
          aria-pressed={micState === "on" ? "true" : "false"}
          disabled={micState === "starting"}
          onClick={onMicClick}
        >
          {micLabel}
        </button>
      </div>
      <StripWave />
      <p id="secure-warning" className={secureWarning ? "secure-warning" : "secure-warning hidden"} role="status">
        {secureWarning}
      </p>
      <p id="mic-error" className={micError ? "secure-warning" : "secure-warning hidden"} role="alert">
        {micError}
      </p>
    </header>
  );
}
