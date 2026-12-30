import { useT } from "../utils/useI18n";

export type MicOption = {
  deviceId: string;
  label: string;
};

type MicPickerProps = {
  devices: MicOption[];
  selectedId: string;
  placeholder: string;
  onChange: (id: string) => void;
  onRescan: () => void;
};

export function MicPicker({ devices, selectedId, placeholder, onChange, onRescan }: MicPickerProps) {
  const t = useT();
  return (
    <div className="mic-row">
      <label htmlFor="mic-select">{t("mic.input")}</label>
      <select id="mic-select" value={devices.length ? selectedId : ""} onChange={(event) => onChange(event.target.value)}>
        {!devices.length ? <option value="">{placeholder}</option> : null}
        {devices.map((device) => (
          <option key={device.deviceId || device.label} value={device.deviceId}>
            {device.label || t("mic.fallback", { id: device.deviceId.slice(0, 8) })}
          </option>
        ))}
      </select>
      <button id="btn-refresh-mics" className="btn btn-ghost" type="button" onClick={onRescan}>
        {t("mic.rescan")}
      </button>
    </div>
  );
}
