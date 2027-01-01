import { StripWave } from "./StripWave";

export type MicUiState = "off" | "on" | "blocked" | "starting";

type TopBarProps = {
  showStrip: boolean;
  secureWarning: string;
  micError: string;
};

export function TopBar({ showStrip, secureWarning, micError }: TopBarProps) {
  if (!showStrip && !secureWarning && !micError) return null;
  return (
    <header className="topbar">
      {showStrip ? <StripWave /> : null}
      <p id="secure-warning" className={secureWarning ? "secure-warning" : "secure-warning hidden"} role="status">
        {secureWarning}
      </p>
      <p id="mic-error" className={micError ? "secure-warning" : "secure-warning hidden"} role="alert">
        {micError}
      </p>
    </header>
  );
}
