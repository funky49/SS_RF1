import { useT } from "../utils/useI18n";

export function StripWave() {
  const t = useT();
  return (
    <canvas
      id="strip-wave"
      className="strip-wave"
      width={800}
      height={56}
      aria-label={t("mic.liveWave")}
    />
  );
}
