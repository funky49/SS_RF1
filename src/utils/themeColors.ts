import { onThemeChange } from "./theme.ts";

const SEMANTIC = Object.freeze({
  warn: "#e8a54b",
  danger: "#e26d5a",
  peak: "#e26d5a",
  peakFft: "#e8a54b",
});

const FALLBACK = Object.freeze({
  window: "#0b0c0e",
  trace: "#39ff14",
  core: "#b6ff9a",
  label: "#eef1f4",
  muted: "#9aa3a8",
  fontMono: '"Courier New", Courier, monospace',
});

export type ThemeColors = {
  window: string;
  windowRgb: number[];
  trace: string;
  traceRgb: number[];
  traceCsv: string;
  core: string;
  coreRgb: number[];
  coreCsv: string;
  label: string;
  muted: string;
  fontMono: string;
  warn: string;
  danger: string;
  peak: string;
  peakFft: string;
};

let cache: ThemeColors | null = null;

function readVar(styles: CSSStyleDeclaration, name: string, fallback: string) {
  const value = styles.getPropertyValue(name).trim();
  return value || fallback;
}

/** Parse #rgb, #rrggbb, or rgb()/rgba() into [r, g, b]. */
export function parseRgb(color: unknown): [number, number, number] {
  const raw = String(color || "").trim();
  const hex = raw.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    const h = hex[1].length === 3 ? hex[1].split("").map((c) => c + c).join("") : hex[1];
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const rgb = raw.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
  return [0, 0, 0];
}

export function rgbCsv(color: unknown) {
  return parseRgb(color).join(", ");
}

export function readThemeColors(): ThemeColors {
  const root = globalThis.document?.documentElement;
  if (!root || typeof globalThis.getComputedStyle !== "function") {
    const windowRgb = parseRgb(FALLBACK.window);
    return {
      ...FALLBACK,
      windowRgb,
      traceRgb: parseRgb(FALLBACK.trace),
      coreRgb: parseRgb(FALLBACK.core),
      traceCsv: rgbCsv(FALLBACK.trace),
      coreCsv: rgbCsv(FALLBACK.core),
      ...SEMANTIC,
    };
  }
  const styles = globalThis.getComputedStyle(root);
  const windowFill = readVar(styles, "--instrument-bg", FALLBACK.window);
  const trace = readVar(styles, "--trace", FALLBACK.trace);
  const core = readVar(styles, "--trace-core", FALLBACK.core);
  const label = readVar(styles, "--instrument-label", FALLBACK.label);
  const muted = readVar(styles, "--instrument-muted", FALLBACK.muted);
  const fontMono = readVar(styles, "--font-mono", FALLBACK.fontMono);
  return {
    window: windowFill,
    windowRgb: parseRgb(windowFill),
    trace,
    traceRgb: parseRgb(trace),
    traceCsv: rgbCsv(trace),
    core,
    coreRgb: parseRgb(core),
    coreCsv: rgbCsv(core),
    label,
    muted,
    fontMono,
    ...SEMANTIC,
  };
}

export function getThemeColors() {
  if (!cache) cache = readThemeColors();
  return cache;
}

export function invalidateThemeColors() {
  cache = null;
}

onThemeChange(() => invalidateThemeColors());
