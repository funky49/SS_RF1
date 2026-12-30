/** DSP helpers + real-world loudness comparisons (relative, uncalibrated). */

import { t } from "./i18n.ts";

const NOTE_NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];

export type SampleBuffer = ArrayLike<number>;
export type SpectrumBuffer = ArrayLike<number>;

export const BANDS = [
  { name: "Sub-bass", min: 20, max: 60, color: "#6b5cff" },
  { name: "Bass", min: 60, max: 250, color: "#3d8bfd" },
  { name: "Low mid", min: 250, max: 500, color: "#2ec4b6" },
  { name: "Mid", min: 500, max: 2000, color: "#3ecf8e" },
  { name: "High mid", min: 2000, max: 4000, color: "#e8c547" },
  { name: "Presence", min: 4000, max: 6000, color: "#e8a54b" },
  { name: "Brilliance", min: 6000, max: 20000, color: "#e26d5a" },
];

/** Singing-voice ranges drawn as GRAPH spectrum markers. */
export const VOICE_TYPES = [
  { name: "Bass", min: 82, max: 330, color: "#9bb7ff" },
  { name: "Baritone", min: 98, max: 392, color: "#6ec8ff" },
  { name: "Tenor", min: 131, max: 523, color: "#7ee0c8" },
  { name: "Alto", min: 175, max: 698, color: "#f0d36a" },
  { name: "Mezzo-soprano", min: 220, max: 880, color: "#f0a36a" },
  { name: "Soprano", min: 262, max: 1047, color: "#f08ab0" },
];

/** Approximate dB SPL examples for relative orientation (not calibrated). */
const LOUDNESS_EXAMPLES = [
  { db: 20, key: "loud.whisper" },
  { db: 30, key: "loud.library" },
  { db: 40, key: "loud.home" },
  { db: 50, key: "loud.fridge" },
  { db: 60, key: "loud.conversation" },
  { db: 70, key: "loud.vacuum" },
  { db: 80, key: "loud.street" },
  { db: 85, key: "loud.motorcycle" },
  { db: 90, key: "loud.mower" },
  { db: 100, key: "loud.subway" },
  { db: 110, key: "loud.concert" },
  { db: 120, key: "loud.siren" },
];

const BAND_KEYS: Record<string, string> = {
  "Sub-bass": "band.subBass",
  Bass: "band.bass",
  "Low mid": "band.lowMid",
  Mid: "band.mid",
  "High mid": "band.highMid",
  Presence: "band.presence",
  Brilliance: "band.brilliance",
};

const VOICE_KEYS: Record<string, string> = {
  Bass: "voice.bass",
  Baritone: "voice.baritone",
  Tenor: "voice.tenor",
  Alto: "voice.alto",
  "Mezzo-soprano": "voice.mezzo",
  Soprano: "voice.soprano",
};

export function bandLabel(name: string) {
  return t(BAND_KEYS[name] || name);
}

export function voiceLabel(name: string) {
  return t(VOICE_KEYS[name] || name);
}

export function compareLoudness(approxDb: number) {
  if (!Number.isFinite(approxDb)) return "—";
  let best = LOUDNESS_EXAMPLES[0];
  let bestDist = Infinity;
  for (const ex of LOUDNESS_EXAMPLES) {
    const d = Math.abs(ex.db - approxDb);
    if (d < bestDist) {
      bestDist = d;
      best = ex;
    }
  }
  return `~${best.db} dB · ${t(best.key)}`;
}

/**
 * Time-domain samples as floats in -1..1. Float32Array input (getFloatTimeDomainData) is returned
 * as is; Uint8Array input (getByteTimeDomainData, 128 = 0) is converted.
 */
export function toFloatSamples(data: SampleBuffer): SampleBuffer {
  if (!(data instanceof Uint8Array)) return data;
  const out = new Float32Array(data.length);
  for (let i = 0; i < data.length; i++) out[i] = (data[i] - 128) / 128;
  return out;
}

export function rmsFromTime(data: SampleBuffer) {
  const x = toFloatSamples(data);
  if (!x.length) return 0;
  let sum = 0;
  for (let i = 0; i < x.length; i++) sum += x[i] * x[i];
  return Math.sqrt(sum / x.length);
}

export function peakFromTime(data: SampleBuffer) {
  const x = toFloatSamples(data);
  let peak = 0;
  for (let i = 0; i < x.length; i++) {
    const v = Math.abs(x[i]);
    if (v > peak) peak = v;
  }
  return peak;
}

/**
 * Zero crossings per sample (0..1), counted around the window mean so DC offset and the 8-bit
 * byte path's 127/128 flicker in silence do not count as crossings.
 */
export function zcrFromTime(data: SampleBuffer) {
  const x = toFloatSamples(data);
  const n = x.length;
  if (n < 2) return 0;
  let mean = 0;
  for (let i = 0; i < n; i++) mean += x[i];
  mean /= n;
  const hyst = 1 / 256;
  let crosses = 0;
  let state = 0;
  for (let i = 0; i < n; i++) {
    const v = x[i] - mean;
    const s = v > hyst ? 1 : v < -hyst ? -1 : 0;
    if (s && s !== state) {
      if (state) crosses++;
      state = s;
    }
  }
  return crosses / n;
}

/**
 * Spectral centroid (Hz): magnitude-weighted mean frequency. Takes the dB spectrum from
 * getFloatFrequencyData (converted to linear magnitude), or a byte spectrum as a fallback
 * (byte values are dB-scaled, which biases the result upward).
 */
export function spectralCentroid(spectrum: SpectrumBuffer, sampleRate: number, fftSize: number) {
  const binHz = sampleRate / fftSize;
  const isDb = spectrum instanceof Float32Array || spectrum instanceof Float64Array;
  let num = 0;
  let den = 0;
  for (let i = 1; i < spectrum.length; i++) {
    const v = spectrum[i];
    const mag = isDb ? (Number.isFinite(v) ? Math.pow(10, v / 20) : 0) : v;
    num += mag * i * binHz;
    den += mag;
  }
  return den > 0 ? num / den : 0;
}

/** In-place iterative radix-2 FFT (length must be a power of two). */
export function fftInPlace(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let tmp = re[i]; re[i] = re[j]; re[j] = tmp;
      tmp = im[i]; im[i] = im[j]; im[j] = tmp;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    const half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < half; k++) {
        const a = i + k;
        const b = a + half;
        const tr = re[b] * cr - im[b] * ci;
        const ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = ncr;
      }
    }
  }
}

let acScratch: { re: Float64Array; im: Float64Array } | null = null;

/**
 * Normalized square difference function (McLeod "NSDF") for lags 0..maxLag:
 * n(τ) = 2·Σ x[i]x[i+τ] / Σ (x[i]² + x[i+τ]²), in -1..1, 1 = the waveform repeats exactly after τ.
 * The autocorrelation is computed with an FFT, so a 4096-sample window costs ~1 ms.
 */
export function nsdf(x: SampleBuffer, maxLag: number) {
  const n = x.length;
  let size = 1;
  while (size < n + maxLag + 1) size <<= 1;
  if (!acScratch || acScratch.re.length !== size) {
    acScratch = { re: new Float64Array(size), im: new Float64Array(size) };
  }
  const { re, im } = acScratch;
  re.fill(0);
  im.fill(0);
  let mean = 0;
  for (let i = 0; i < n; i++) mean += x[i];
  mean /= n;
  for (let i = 0; i < n; i++) re[i] = x[i] - mean;
  const xd = Float64Array.from(re.subarray(0, n));
  fftInPlace(re, im);
  for (let k = 0; k < size; k++) {
    re[k] = re[k] * re[k] + im[k] * im[k];
    im[k] = 0;
  }
  // The power spectrum is real and even, so the forward FFT equals size × the inverse FFT.
  fftInPlace(re, im);
  const out = new Float64Array(maxLag + 1);
  let m = 0;
  for (let i = 0; i < n; i++) m += 2 * xd[i] * xd[i];
  for (let tau = 0; tau <= maxLag; tau++) {
    if (tau > 0) m -= xd[tau - 1] * xd[tau - 1] + xd[n - tau] * xd[n - tau];
    out[tau] = m > 1e-12 ? (2 * re[tau]) / size / m : 0;
  }
  return out;
}

export type PitchEstimate = { hz: number; confidence: number };

/**
 * Fundamental frequency by the McLeod pitch method: take the highest point of each positive NSDF
 * lobe after the first zero crossing ("key maxima") and pick the *first* one reaching `threshold`
 * × the best, refined by parabolic interpolation. Picking the first strong repeat (not the global
 * maximum) avoids both the tiny-lag artefact and octave-down errors. Accepts float or byte samples.
 * Returns { hz: 0 } when the window is silent, aperiodic (clarity < minClarity) or the pitch lies
 * outside [minHz, maxHz]. Two tones share one period at their common divisor (40 + 60 Hz → 20 Hz).
 */
export function estimatePitch(
  data: SampleBuffer,
  sampleRate: number,
  minHz = 20,
  maxHz = 2000,
  { threshold = 0.9, minClarity = 0.5 } = {},
): PitchEstimate {
  const none = { hz: 0, confidence: 0 };
  const x = toFloatSamples(data);
  const n = x.length;
  if (n < 64) return none;
  let mean = 0;
  for (let i = 0; i < n; i++) mean += x[i];
  mean /= n;
  let energy = 0;
  for (let i = 0; i < n; i++) energy += (x[i] - mean) * (x[i] - mean);
  if (!(energy / n > 1e-10)) return none;

  const minLag = Math.max(2, Math.floor(sampleRate / maxHz));
  const maxLag = Math.min(Math.floor(n * 0.75), Math.ceil((1.05 * sampleRate) / minHz));
  if (maxLag <= minLag + 2) return none;
  const d = nsdf(x, maxLag + 1);

  const keys: number[] = [];
  let tau = 1;
  while (tau <= maxLag && d[tau] > 0) tau++;
  let best = -1;
  for (; tau <= maxLag; tau++) {
    if (d[tau] > 0) {
      if (best < 0 || d[tau] > d[best]) best = tau;
    } else if (best >= 0) {
      keys.push(best);
      best = -1;
    }
  }
  if (best >= 0 && d[best] >= d[best + 1]) keys.push(best);
  if (!keys.length) return none;

  let top = 0;
  for (const k of keys) top = Math.max(top, d[k]);
  const pick = keys.find((k) => d[k] >= threshold * top);
  if (pick == null || pick < minLag) return { hz: 0, confidence: Math.max(0, top) };

  const a = d[pick - 1];
  const b = d[pick];
  const c = d[pick + 1];
  const denom = a - 2 * b + c;
  const delta = denom < 0 ? Math.max(-0.5, Math.min(0.5, (0.5 * (a - c)) / denom)) : 0;
  const clarity = Math.min(1, b - 0.25 * (a - c) * delta);
  const hz = sampleRate / (pick + delta);
  if (clarity < minClarity || hz < minHz * 0.97 || hz > maxHz) return { hz: 0, confidence: Math.max(0, clarity) };
  return { hz, confidence: clarity };
}

export type EchoHit = { delaySec: number; ratio: number; clapIndex: number; echoIndex: number };

/**
 * Delay (s) from a clap to its first distinct echo inside one time-domain window, or null.
 * Finds the clap peak, waits until the direct sound's envelope has decayed below `decay` × peak,
 * then takes the strongest later envelope peak if it reaches `minRatio` × peak. Needs the clap
 * near the start of the window (the window length bounds the measurable distance).
 */
export function findEcho(
  data: SampleBuffer,
  sampleRate: number,
  { decay = 0.25, minRatio = 0.2, minDelayMs = 3 } = {},
): EchoHit | null {
  const x = toFloatSamples(data);
  const n = x.length;
  const win = Math.max(1, Math.round(sampleRate * 0.0005));
  const env = new Float32Array(n);
  let acc = 0;
  for (let i = 0; i < n; i++) {
    acc += Math.abs(x[i]);
    if (i >= win) acc -= Math.abs(x[i - win]);
    env[i] = acc / Math.min(i + 1, win);
  }
  let p = 0;
  for (let i = 1; i < n; i++) if (env[i] > env[p]) p = i;
  const peak = env[p];
  if (!(peak > 0)) return null;
  let i = p;
  while (i < n && env[i] > decay * peak) i++;
  i = Math.max(i, p + Math.round((minDelayMs / 1000) * sampleRate));
  if (i >= n) return null;
  // An echo must rise clearly out of the decaying tail (≥ 1.5 × the lowest point before it).
  const rises = new Float32Array(n);
  let lo = env[i];
  let strongest = 0;
  for (let k = i; k < n; k++) {
    if (env[k] < lo) lo = env[k];
    if (env[k] >= 1.5 * lo && env[k] >= minRatio * peak) {
      rises[k] = env[k];
      strongest = Math.max(strongest, env[k]);
    }
  }
  if (!strongest) return null;
  let e = -1;
  for (let k = i; k < n; k++) {
    if (rises[k] >= 0.7 * strongest) {
      e = k;
      while (e + 1 < n && env[e + 1] >= env[e]) e++;
      break;
    }
  }
  return { delaySec: (e - p) / sampleRate, ratio: env[e] / peak, clapIndex: p, echoIndex: e };
}

export function hzToNote(hz: number) {
  if (!hz || hz <= 0) return { name: "—", octave: "" as const, cents: 0 };
  const midi = 69 + 12 * Math.log2(hz / 440);
  const rounded = Math.round(midi);
  const name = NOTE_NAMES[((rounded % 12) + 12) % 12];
  const octave = Math.floor(rounded / 12) - 1;
  const cents = Math.round((midi - rounded) * 100);
  return { name, octave, cents, midi: rounded };
}

/** Map relative RMS to approximate dB SPL-ish scale for UI (uncalibrated). */
export function relativeDb(rms: number) {
  if (!(rms > 1e-8)) return -80;
  // Assume full-scale ~94 dB-ish for phone mic ballpark; offset for display
  const dbfs = 20 * Math.log10(rms);
  return Math.max(-80, Math.min(120, dbfs + 94));
}

export const ZOOM_PRESETS = ["20-80", "60-2800", "20-20000", "20-64000"];

export function parseZoom(zoom: unknown) {
  const [a, b] = String(zoom).split("-").map(Number);
  if (!(a >= 0) || !(b > a)) return { minHz: 20, maxHz: 20000 };
  return { minHz: a, maxHz: b };
}

export class PeakHold {
  value: number;
  decayPerSec: number;
  lastTs: number;

  constructor(decayPerSec = 0.35) {
    this.value = -Infinity;
    this.decayPerSec = decayPerSec;
    this.lastTs = performance.now();
  }

  update(v: number) {
    const now = performance.now();
    const dt = (now - this.lastTs) / 1000;
    this.lastTs = now;
    if (v > this.value) {
      this.value = v;
    } else if (Number.isFinite(this.value)) {
      this.value -= this.decayPerSec * dt * Math.max(1, Math.abs(this.value) * 0.05 + 1);
    }
    return this.value;
  }

  reset() {
    this.value = -Infinity;
  }
}

/** A pause longer than this between taps starts a new tap sequence. */
const TAP_RESET_MS = 2500;
/** Onsets older than this are forgotten, so a pause does not blend old and new tempos. */
const ONSET_WINDOW_MS = 10000;

/** Simple onset-flux BPM estimator */
export class BpmTracker {
  prev: number | null;
  onsets: number[];
  tapTimes: number[];

  constructor() {
    this.prev = null;
    this.onsets = [];
    this.tapTimes = [];
  }

  resetTaps() {
    this.tapTimes = [];
  }

  tap(t = performance.now()) {
    const last = this.tapTimes[this.tapTimes.length - 1];
    if (last != null && t - last > TAP_RESET_MS) this.tapTimes = [];
    this.tapTimes.push(t);
    if (this.tapTimes.length > 12) this.tapTimes.shift();
    return this.tapBpm();
  }

  tapBpm() {
    if (this.tapTimes.length < 2) return 0;
    const intervals: number[] = [];
    for (let i = 1; i < this.tapTimes.length; i++) {
      intervals.push(this.tapTimes[i] - this.tapTimes[i - 1]);
    }
    const avg = intervals.reduce((a, b) => a + b, 0) / intervals.length;
    if (avg <= 0) return 0;
    return Math.round(60000 / avg);
  }

  feed(freqBytes: ArrayLike<number>, t = performance.now()) {
    let energy = 0;
    // Focus mid-high for onsets
    const start = Math.floor(freqBytes.length * 0.05);
    const end = Math.floor(freqBytes.length * 0.5);
    for (let i = start; i < end; i++) energy += freqBytes[i];
    energy /= end - start;

    while (this.onsets.length && t - this.onsets[0] > ONSET_WINDOW_MS) this.onsets.shift();
    if (this.prev != null) {
      const flux = Math.max(0, energy - this.prev);
      if (flux > 12) {
        if (!this.onsets.length || t - this.onsets[this.onsets.length - 1] > 180) {
          this.onsets.push(t);
          if (this.onsets.length > 24) this.onsets.shift();
        }
      }
    }
    this.prev = energy;
    return this.autoBpm();
  }

  /** Forget the previous frame (after a gap in feeding) so the first new frame is not an onset. */
  resetFlux() {
    this.prev = null;
  }

  autoBpm() {
    if (this.onsets.length < 4) return 0;
    const intervals: number[] = [];
    for (let i = 1; i < this.onsets.length; i++) {
      intervals.push(this.onsets[i] - this.onsets[i - 1]);
    }
    intervals.sort((a, b) => a - b);
    const mid = intervals[Math.floor(intervals.length / 2)];
    if (mid <= 0) return 0;
    let bpm = 60000 / mid;
    while (bpm < 70) bpm *= 2;
    while (bpm > 180) bpm /= 2;
    return Math.round(bpm);
  }
}

/** Longest gap (ms) between feeds that is counted; longer gaps (mic off, tab hidden) are skipped. */
const DOSE_MAX_GAP_MS = 1000;

export type DoseSummary = {
  running: boolean;
  hours: number;
  dosePct: number;
  currentDb: number;
  adviceKey: string;
};

/**
 * NIOSH-style noise dose: 100 % = 8 h at 85 dB with a 3 dB exchange rate (each +3 dB halves the
 * allowed time). Levels below 80 dB are not counted. Gaps longer than DOSE_MAX_GAP_MS between
 * readings are not counted either, since nothing was measured.
 */
export class DoseMeter {
  running: boolean;
  startedAt: number;
  elapsedMs: number;
  lastTick: number;
  weightedSum: number;
  samples: number;

  constructor() {
    this.running = false;
    this.startedAt = 0;
    this.elapsedMs = 0;
    this.lastTick = 0;
    this.weightedSum = 0;
    this.samples = 0;
    this.reset();
  }

  start(now = performance.now()) {
    if (this.running) return;
    this.running = true;
    this.lastTick = now;
    if (!this.startedAt) this.startedAt = now;
  }

  pause(now = performance.now()) {
    if (!this.running) return;
    this.running = false;
    this.elapsedMs += Math.min(DOSE_MAX_GAP_MS, Math.max(0, now - this.lastTick));
  }

  reset() {
    this.running = false;
    this.startedAt = 0;
    this.elapsedMs = 0;
    this.lastTick = 0;
    this.weightedSum = 0;
    this.samples = 0;
  }

  feed(approxDb: number, now = performance.now()) {
    if (!this.running || !Number.isFinite(approxDb)) return this.summary(approxDb);
    const gapMs = Math.max(0, now - this.lastTick);
    this.lastTick = now;
    if (gapMs > DOSE_MAX_GAP_MS) return this.summary(approxDb);
    const dt = gapMs / 1000;
    this.elapsedMs += gapMs;
    const weight = approxDb >= 80 ? Math.pow(2, (approxDb - 85) / 3) : 0;
    this.weightedSum += weight * dt;
    this.samples++;
    return this.summary(approxDb);
  }

  summary(approxDb: number): DoseSummary {
    const hours = this.elapsedMs / 3600000;
    const dosePct = Math.min(999, (this.weightedSum / (8 * 3600)) * 100);
    return {
      running: this.running,
      hours,
      dosePct,
      currentDb: approxDb,
      adviceKey: approxDb >= 100 ? "dose.very" : approxDb >= 85 ? "dose.high" : "dose.low",
    };
  }
}
