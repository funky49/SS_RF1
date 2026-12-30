export const SETTINGS_KEY = "soundseer.settings.v1";
export const UNITS_KEY = "soundseer.units.v1";
export const THEME_KEY = "soundseer.theme.v1";
export const LANG_KEY = "soundseer.lang.v1";

export const STORAGE_KEYS = [SETTINGS_KEY, UNITS_KEY, THEME_KEY, LANG_KEY] as const;
export const PAINT_CACHE_KEYS = [THEME_KEY, LANG_KEY] as const;

export const TAB_DATA = "data";
export const TAB_GRAPH = "graph";
export const TAB_TOYS = "toys";
export const TABS = [TAB_DATA, TAB_GRAPH, TAB_TOYS] as const;
export type TabId = (typeof TABS)[number];
export const DEFAULT_TAB: TabId = TAB_DATA;

export const THEME_1960S = "1960s";
export const THEME_1970S = "1970s";
export const THEME_1980S = "1980s";
export const THEMES = [THEME_1960S, THEME_1970S, THEME_1980S] as const;
export type ThemeId = (typeof THEMES)[number];
export const DEFAULT_THEME: ThemeId = THEME_1980S;

export const LANG_EN = "en";
export const LANG_FR = "fr";
export const LANG_ES = "es";
export const LANG_TLH = "tlh";
export const LANGS = [LANG_EN, LANG_FR, LANG_ES, LANG_TLH] as const;
export type LangId = (typeof LANGS)[number];
export const DEFAULT_LANG: LangId = LANG_EN;

export const METRIC = "metric";
export const AMERICAN = "american";
export const SYSTEMS = [METRIC, AMERICAN] as const;
export type UnitSystem = (typeof SYSTEMS)[number];

export const ZOOM_PRESETS = ["20-80", "60-2800", "20-20000", "20-64000"] as const;
export const DEFAULT_ZOOM = "20-20000";
export const LEGACY_ZOOMS = ["80-3000", "60-2500"] as const;
export const REWRITTEN_ZOOM = "60-2800";

export const VIZ_MODES = ["waveform", "oscilloscope", "fft", "spectrogram", "circular", "waterfall"] as const;
export const DEFAULT_VIZ = "fft";
export const DEFAULT_TOOL = "info";

export const SPLASH_MS = 1600;
export const HUM_INTERVAL_MS = 250;
export const ANALYSER_FFT_SIZE = 4096;
export const HUM_FFT_SIZE = 32768;

export const THEME_CANVAS: Record<ThemeId, string> = {
  "1960s": "#2d3438",
  "1970s": "#3b2a1e",
  "1980s": "#121315",
};

export const SETTINGS_DEFAULTS = {
  tab: DEFAULT_TAB,
  tool: DEFAULT_TOOL,
  viz: DEFAULT_VIZ,
  zoom: DEFAULT_ZOOM,
  deviceId: "",
};
