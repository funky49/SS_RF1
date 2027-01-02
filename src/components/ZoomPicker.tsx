import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { DEFAULT_ZOOM, ZOOM_PRESET_META, ZOOM_PRESETS, type ZoomPreset } from "../config";
import { useT } from "../utils/useI18n";

type ZoomPickerProps = {
  value: string;
  disabled: boolean;
  onChange: (zoom: ZoomPreset) => void;
};

function isZoomPreset(value: string): value is ZoomPreset {
  return (ZOOM_PRESETS as readonly string[]).includes(value);
}

const PHONE_ZOOM_KEYS: Partial<Record<ZoomPreset, string>> = {
  "20-20000": "zoom.hearingShort",
  "20-64000": "zoom.catShort",
};

export function ZoomPicker({ value, disabled, onChange }: ZoomPickerProps) {
  const t = useT();
  const pickerRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const preset = isZoomPreset(value) ? value : DEFAULT_ZOOM;
  const meta = ZOOM_PRESET_META[preset];

  useEffect(() => {
    if (disabled && open) setOpen(false);
  }, [disabled, open]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (ev: PointerEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(ev.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const current = menuRef.current?.querySelector<HTMLButtonElement>(`[data-zoom="${preset}"]`);
    current?.focus();
  }, [open, preset]);

  function choose(next: string) {
    if (!isZoomPreset(next)) return;
    onChange(next);
    setOpen(false);
    btnRef.current?.focus();
  }

  function onMenuKey(ev: KeyboardEvent<HTMLUListElement>) {
    const opts = [...(menuRef.current?.querySelectorAll<HTMLButtonElement>("[data-zoom]") ?? [])];
    const i = opts.indexOf(document.activeElement as HTMLButtonElement);
    if (ev.key === "Escape") {
      ev.preventDefault();
      setOpen(false);
      btnRef.current?.focus();
    } else if (ev.key === "ArrowDown") {
      ev.preventDefault();
      opts[Math.min(opts.length - 1, i + 1)]?.focus();
    } else if (ev.key === "ArrowUp") {
      ev.preventDefault();
      opts[Math.max(0, i - 1)]?.focus();
    } else if (ev.key === "Home") {
      ev.preventDefault();
      opts[0]?.focus();
    } else if (ev.key === "End") {
      ev.preventDefault();
      opts[opts.length - 1]?.focus();
    }
  }

  return (
    <div className="zoom-field">
      <span id="zoom-caption">{t("graph.zoom")}</span>
      <div className="zoom-picker" ref={pickerRef}>
        <button
          type="button"
          id="zoom-select"
          className="zoom-btn"
          ref={btnRef}
          disabled={disabled}
          aria-labelledby="zoom-caption"
          aria-haspopup="listbox"
          aria-expanded={open ? "true" : "false"}
          aria-controls="zoom-menu"
          aria-label={`${t("graph.zoom")}: ${t(meta.key)} ${meta.range}`}
          onClick={() => {
            if (disabled) return;
            setOpen((was) => !was);
          }}
          onKeyDown={(ev) => {
            if (ev.key === "ArrowDown" || ev.key === "Enter" || ev.key === " ") {
              ev.preventDefault();
              if (!disabled) setOpen(true);
            }
          }}
        >
          <svg className="zoom-icon" aria-hidden="true" viewBox="0 0 24 24">
            <use href={`#zoom-icon-${meta.icon}`} />
          </svg>
          <span className="zoom-btn-copy">
            <span className="zoom-name">
              <span className="zoom-name-full">{t(meta.key)}</span>
              {PHONE_ZOOM_KEYS[preset] ? <span className="zoom-name-short">{t(PHONE_ZOOM_KEYS[preset]!)}</span> : null}
            </span>
            <span className="zoom-range">{meta.range}</span>
          </span>
        </button>
        <ul id="zoom-menu" className="zoom-menu" role="listbox" hidden={!open} ref={menuRef} onKeyDown={onMenuKey}>
          {ZOOM_PRESETS.map((zoom) => {
            const item = ZOOM_PRESET_META[zoom];
            const on = zoom === preset;
            return (
              <li key={zoom}>
                <button
                  type="button"
                  className={on ? "zoom-opt active" : "zoom-opt"}
                  role="option"
                  data-zoom={zoom}
                  aria-selected={on ? "true" : "false"}
                  onClick={() => choose(zoom)}
                >
                  <svg className="zoom-icon" aria-hidden="true" viewBox="0 0 24 24">
                    <use href={`#zoom-icon-${item.icon}`} />
                  </svg>
                  <span className="zoom-name">{t(item.key)}</span>
                  <span className="zoom-range">{item.range}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
