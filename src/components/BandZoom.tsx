import { useEffect, useRef, type CSSProperties } from "react";
import { ALL_BAND_KEY } from "../config";
import { BANDS, bandLabel } from "../utils/metrics";
import { getThemeColors } from "../utils/themeColors";
import { formatHz, type VisualizerHost } from "../utils/visualizers";
import { useT } from "../utils/useI18n";

function bandNameParts(label: string) {
  return label.split(/[\s-]+/).filter(Boolean);
}

function BandName({ label }: { label: string }) {
  const parts = bandNameParts(label);
  return (
    <span className="band-btn-name">
      <span className="band-btn-full">{label}</span>
      {parts.length >= 2 ? (
        <span className="band-btn-split" aria-hidden="true">
          <span className="band-btn-line">{parts[0]}</span>
          <span className="band-btn-line">{parts.slice(1).join(" ")}</span>
        </span>
      ) : null}
    </span>
  );
}

type BandZoomProps = {
  host: VisualizerHost;
  activeBand: string;
  themeTick: number;
  langTick: string;
  zoom: string;
};

export function BandZoom({ host, activeBand, themeTick, langTick, zoom }: BandZoomProps) {
  const t = useT();
  const barRef = useRef<HTMLDivElement>(null);
  const muted = getThemeColors().muted;

  useEffect(() => {
    const bar = barRef.current;
    const active = bar?.querySelector<HTMLButtonElement>(".band-btn.active");
    if (!bar || !active) return;
    const { offsetLeft: l, offsetWidth: w } = active;
    const view = bar.clientWidth;
    if (l < bar.scrollLeft || l + w > bar.scrollLeft + view) {
      bar.scrollTo({ left: l - (view - w) / 2, behavior: "smooth" });
    }
  }, [activeBand, themeTick, langTick, zoom]);

  return (
    <div id="band-zoom" className="band-zoom" role="toolbar" aria-label={t("graph.bandZoom")} ref={barRef}>
      <button
        type="button"
        className={activeBand === ALL_BAND_KEY ? "band-btn active" : "band-btn"}
        data-band={ALL_BAND_KEY}
        style={{ ["--c"]: muted } as CSSProperties}
        aria-pressed={activeBand === ALL_BAND_KEY ? "true" : "false"}
        onClick={() => host.zoomToBand(ALL_BAND_KEY)}
      >
        <BandName label={t("graph.all")} />
      </button>
      {BANDS.map((band) => {
        const on = activeBand === band.name;
        const available = host.bandAvailable(band);
        return (
          <button
            key={band.name}
            type="button"
            className={on ? "band-btn active" : "band-btn"}
            data-band={band.name}
            style={{ ["--c"]: band.color } as CSSProperties}
            aria-pressed={on ? "true" : "false"}
            disabled={!available}
            onClick={() => host.zoomToBand(band.name)}
          >
            <BandName label={bandLabel(band.name)} />
            <span className="band-btn-range">{`${formatHz(band.min)}–${formatHz(band.max)}`}</span>
          </button>
        );
      })}
    </div>
  );
}
