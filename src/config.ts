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
export type VizMode = (typeof VIZ_MODES)[number];
export const DEFAULT_VIZ: VizMode = "fft";
export const DEFAULT_TOOL = "info";

export const DATA_SORT_PRIORITY = "priority";
export const DATA_SORT_METER = "meter";
export const DATA_SORTS = [DATA_SORT_PRIORITY, DATA_SORT_METER] as const;
export type DataSort = (typeof DATA_SORTS)[number];
export const DEFAULT_DATA_SORT: DataSort = DATA_SORT_PRIORITY;

export const TOOLS_IDS = ["info", "sounds", "flashbang", "room", "rpm", "dose", "pitch"] as const;
export const TOYLAB_IDS = ["mosquito", "aircraft", "leak", "bpm", "periodicity"] as const;
export const TOOL_IDS = [...TOOLS_IDS, ...TOYLAB_IDS] as const;
export type ToolId = (typeof TOOL_IDS)[number];

export const CLAP_PEAK = 0.3;
export const CLAP_TIMEOUT_MS = 500;
export const DETECTOR_ANALYSIS_MS = 100;
export const INFO_REFRESH_MS = 2000;
export const FLASH_ARM_DELAY_MS = 200;
export const FLASH_BANG_RMS = 0.25;

export const ZOOM_PRESET_META = {
  "20-80": { key: "zoom.bass", range: "20–80 Hz", icon: "speaker" },
  "60-2800": { key: "zoom.voice", range: "60–2800 Hz", icon: "lips" },
  "20-20000": { key: "zoom.hearing", range: "20 Hz–20 kHz", icon: "ear" },
  "20-64000": { key: "zoom.cat", range: "20 Hz–64 kHz", icon: "cat" },
} as const;
export type ZoomPreset = (typeof ZOOM_PRESETS)[number];

export const FREQ_LIMIT_MIN = 20;
export const GRAPH_MIN_SPAN_HZ = 10;
export const GRAPH_ANIM_MS = 320;
export const SMOOTH_PX_PER_BIN = 2;
export const WATERFALL_ROWS = 64;
export const ALL_BAND_KEY = "all";

export const MIN_FFT = 4096;
export const MAX_FFT = 32768;
export const TARGET_BINS = 128;
export const DOWNSIZE_HYSTERESIS = 1.25;

export const TIME_DIVS_MS = [0.2, 0.5, 1, 2, 5, 10] as const;
export const GAINS = [1, 2, 4, 8, 16] as const;
export const TRIGGER_MODES = ["auto", "normal", "off"] as const;
export type TriggerMode = (typeof TRIGGER_MODES)[number];
export const H_DIVS = 10;
export const V_DIVS = 8;
export const BASE_UNITS_PER_DIV = 0.25;
export const PRE_TRIGGER_DIVS = 1;
export const MIN_SEARCH_SAMPLES = 512;
export const HYSTERESIS_DIVS = 0.1;
export const SCOPE_DEFAULTS = {
  timeDivMs: 2,
  gain: 1,
  triggerMode: "auto" as TriggerMode,
  level: 0,
  persistence: 0.35,
  peakHold: false,
};
export const SCOPE_STATUS_MS = 120;

export const GESTURE_DOUBLE_TAP_MS = 350;
export const GESTURE_TAP_SLOP_PX = 12;
export const GESTURE_DOUBLE_TAP_DIST_PX = 40;

export const SPLASH_MS = 1600;
export const HUM_INTERVAL_MS = 250;
export const ANALYSER_FFT_SIZE = 4096;
export const HUM_FFT_SIZE = 32768;
export const PITCH_TRACE_LEN = 180;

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
  dataSort: DEFAULT_DATA_SORT,
};
