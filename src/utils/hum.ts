/**
 * Mains hum detector (50 Hz vs 60 Hz). Pure DSP with no DOM / Web Audio dependency, unit tested
 * under node.
 *
 * Input is one long, contiguous float time-domain window (the app uses a dedicated AnalyserNode
 * with fftSize 32768, i.e. ~0.68 s at 48 kHz). The window is low-passed and decimated to ~3 kHz,
 * Hann-windowed, and probed with Goertzel filters on a 0.2 Hz grid around each harmonic
 * (50/100/150/200 and 60/120/180/240 Hz). Each harmonic is compared with the median level of
 * probes a few Hz either side (its local noise floor), so only narrow tones count.
 *
 * Phone mics and voice processing often high-pass away the 50/60 Hz fundamental, so the
 * harmonics count as much as the fundamental.
 */

export const MAINS = [50, 60] as const;
export const HARMONICS = [1, 2, 3, 4] as const;

export type MainsHz = (typeof MAINS)[number];

export type HumHarmonic = {
  k: number;
  targetHz: number;
  hz: number;
  db: number;
  floorDb: number;
  snrDb: number;
  present: boolean;
};

export type HumFamily = {
  mains: number;
  harmonics: HumHarmonic[];
  presentCount: number;
  score: number;
  topSnrDb: number;
  fundamentalHz: number;
};

export type HumAnalysis = {
  valid: boolean;
  rate: number;
  windowSec: number;
  resolutionHz: number;
  families: Record<number, HumFamily>;
};

export type HumTrackedHarmonic = {
  k: number;
  targetHz: number;
  hz: number;
  snrDb: number;
  presence: number;
};

export type HumFamilyStats = {
  mains: number;
  presence: number;
  fundamentalHz: number;
  count: number;
  topSnrDb: number;
  score: number;
  harmonics: HumTrackedHarmonic[];
};

export type HumResult = {
  status: "none" | "possible" | "likely";
  mains: number | "ambiguous" | null;
  fundamentalHz: number;
  levelDb: number;
  presence: number;
  harmonics: HumTrackedHarmonic[];
  family: number;
  families: Record<number, HumFamilyStats>;
  warmingUp: boolean;
};

type HumFrame = { t: number; a: HumAnalysis };

/** Decimated sample rate the analysis aims for (Nyquist ≈ 1.5 kHz, far above 240 Hz). */
const TARGET_RATE = 3000;
const LOWPASS_HZ = 700;
/** A harmonic is "present" when it stands this far above its local floor. */
export const PRESENT_SNR_DB = 10;
const GRID_STEP_HZ = 0.2;
/**
 * Floor probes, in multiples of the Hann main-lobe half-width (2 / window seconds). The floor is
 * measured through a 4-term Blackman-Harris window (side lobes −92 dB, main lobe ±4 bins = 2
 * half-widths), so a strong hum's own leakage does not lift its floor.
 */
const FLOOR_OFFSETS = [2.3, 2.5, 2.7, 2.9, 3.1, 3.3, 3.5];
/** Floor probes closer than this (× half-width) to any candidate harmonic are skipped. */
const FLOOR_EXCLUDE_LOBES = 2.2;
/** Peak-guard probes closer than this (× half-width) to another candidate harmonic are skipped. */
const EXCLUDE_LOBES = 1.2;
/** Equivalent noise bandwidths (bins) to put both windows' noise floors on the same scale. */
const ENBW_HANN = 1.5;
const ENBW_BH = 2.0044;
/** Neighbourhood (× half-width from the peak) the candidate must dominate by DOMINANCE_DB. */
const NEIGHBOR_OFFSETS = [1.0, 1.25, 1.5, 1.75, 2.0];
const DOMINANCE_DB = 6;

/** Search half-width (Hz) around harmonic k: grid frequency deviates up to ~±0.3 Hz (×k). */
export function harmonicTolerance(k: number) {
  return 0.2 + 0.3 * k;
}

const median = (values: ArrayLike<number>) => {
  if (!values.length) return 0;
  const a = Array.from(values).sort((x, y) => x - y);
  const m = a.length >> 1;
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
};

const firCache = new Map<string, Float64Array>();

/** Blackman-windowed sinc low-pass, unity DC gain. */
export function designLowpass(sampleRate: number, cutoffHz: number, taps: number) {
  const key = `${sampleRate}|${cutoffHz}|${taps}`;
  const cached = firCache.get(key);
  if (cached) return cached;
  const h = new Float64Array(taps);
  const fc = cutoffHz / sampleRate;
  const mid = (taps - 1) / 2;
  let sum = 0;
  for (let i = 0; i < taps; i++) {
    const x = i - mid;
    const sinc = x === 0 ? 2 * fc : Math.sin(2 * Math.PI * fc * x) / (Math.PI * x);
    const w = 0.42 - 0.5 * Math.cos((2 * Math.PI * i) / (taps - 1)) + 0.08 * Math.cos((4 * Math.PI * i) / (taps - 1));
    h[i] = sinc * w;
    sum += h[i];
  }
  for (let i = 0; i < taps; i++) h[i] /= sum;
  firCache.set(key, h);
  return h;
}

/** Low-pass + integer decimation to ~TARGET_RATE. Returns { data: Float64Array, rate }. */
export function decimateForHum(samples: ArrayLike<number>, sampleRate: number) {
  const factor = Math.max(1, Math.floor(sampleRate / TARGET_RATE));
  const rate = sampleRate / factor;
  if (factor === 1) return { data: Float64Array.from(samples), rate };
  const h = designLowpass(sampleRate, LOWPASS_HZ, 16 * factor + 1);
  const taps = h.length;
  const count = samples.length >= taps ? Math.floor((samples.length - taps) / factor) + 1 : 0;
  const out = new Float64Array(count);
  for (let j = 0; j < count; j++) {
    const base = j * factor;
    let acc = 0;
    for (let t = 0; t < taps; t++) acc += h[t] * samples[base + t];
    out[j] = acc;
  }
  return { data: out, rate };
}

/** Goertzel power |X(f)|² of an already-windowed buffer at any (non-bin) frequency. */
export function tonePower(xw: ArrayLike<number>, rate: number, hz: number) {
  const c = 2 * Math.cos((2 * Math.PI * hz) / rate);
  let s1 = 0;
  let s2 = 0;
  for (let i = 0; i < xw.length; i++) {
    const s = xw[i] + c * s1 - s2;
    s2 = s1;
    s1 = s;
  }
  return Math.max(0, s1 * s1 + s2 * s2 - c * s1 * s2);
}

function emptyFamily(F: number): HumFamily {
  return {
    mains: F,
    harmonics: HARMONICS.map((k) => ({ k, targetHz: F * k, hz: F * k, db: -Infinity, floorDb: -Infinity, snrDb: 0, present: false })),
    presentCount: 0,
    score: 0,
    topSnrDb: 0,
    fundamentalHz: 0,
  };
}

/**
 * One-window analysis. Returns per-mains-family harmonic levels:
 * { valid, rate, windowSec, resolutionHz, families: { 50: Family, 60: Family } }, where Family is
 * { harmonics: [{ k, targetHz, hz, db, floorDb, snrDb, present }], presentCount, score,
 *   topSnrDb, fundamentalHz }. Levels are dB relative to full scale (sine amplitude).
 */
export function analyzeHum(samples: ArrayLike<number>, sampleRate: number): HumAnalysis {
  const { data, rate } = decimateForHum(samples, sampleRate);
  const n = data.length;
  const families: Record<number, HumFamily> = { 50: emptyFamily(50), 60: emptyFamily(60) };
  if (n < rate * 0.3) return { valid: false, rate, windowSec: n / rate, resolutionHz: 0, families };

  let mean = 0;
  for (let i = 0; i < n; i++) mean += data[i];
  mean /= n;
  const xw = new Float64Array(n);
  const xb = new Float64Array(n);
  let wsum = 0;
  let bsum = 0;
  let energy = 0;
  for (let i = 0; i < n; i++) {
    const ph = (2 * Math.PI * i) / (n - 1);
    const w = 0.5 - 0.5 * Math.cos(ph);
    const b = 0.35875 - 0.48829 * Math.cos(ph) + 0.14128 * Math.cos(2 * ph) - 0.01168 * Math.cos(3 * ph);
    xw[i] = (data[i] - mean) * w;
    xb[i] = (data[i] - mean) * b;
    wsum += w;
    bsum += b;
    energy += xw[i] * xw[i];
  }
  const windowSec = n / rate;
  const resolutionHz = 2 / windowSec;
  if (!(energy > 1e-18)) return { valid: false, rate, windowSec, resolutionHz, families };

  const scale = 20 * Math.log10(2 / wsum);
  const dbAt = (hz: number) => 10 * Math.log10(tonePower(xw, rate, hz) + 1e-30) + scale;
  const floorScale = 20 * Math.log10(2 / bsum) - 10 * Math.log10(ENBW_BH / ENBW_HANN);
  const floorDbAt = (hz: number) => 10 * Math.log10(tonePower(xb, rate, hz) + 1e-30) + floorScale;
  const targets = MAINS.flatMap((F) => HARMONICS.map((k) => F * k));
  const exclude = EXCLUDE_LOBES * resolutionHz;
  const floorExclude = FLOOR_EXCLUDE_LOBES * resolutionHz;

  for (const F of MAINS) {
    const fam = families[F];
    fam.harmonics = HARMONICS.map((k) => {
      const target = F * k;
      const empty = { k, targetHz: target, hz: target, db: -Infinity, floorDb: -Infinity, snrDb: 0, present: false };
      if (target > rate * 0.4) return empty;
      const tol = harmonicTolerance(k);
      const steps = Math.round(tol / GRID_STEP_HZ) + 1;
      const vals: number[] = [];
      for (let j = -steps; j <= steps; j++) vals.push(dbAt(target + j * GRID_STEP_HZ));
      let bi = 0;
      for (let j = 1; j < vals.length; j++) if (vals[j] > vals[bi]) bi = j;
      const localMax = bi > 0 && bi < vals.length - 1;
      let delta = 0;
      let db = vals[bi];
      if (localMax) {
        const a = vals[bi - 1];
        const c = vals[bi + 1];
        const denom = a - 2 * db + c;
        if (denom < 0) {
          delta = Math.max(-0.5, Math.min(0.5, (0.5 * (a - c)) / denom));
          db -= 0.25 * (a - c) * delta;
        }
      }
      const hz = target + (bi - steps + delta) * GRID_STEP_HZ;

      const floorVals: number[] = [];
      for (const m of FLOOR_OFFSETS) {
        for (const sign of [-1, 1]) {
          const f = target + sign * m * resolutionHz;
          if (f < 15 || f > rate * 0.45) continue;
          if (targets.some((t) => Math.abs(f - t) < floorExclude)) continue;
          floorVals.push(floorDbAt(f));
        }
      }
      const floorDb = floorVals.length ? median(floorVals) : -Infinity;
      const snrDb = Number.isFinite(floorDb) ? db - floorDb : 0;

      // Leakage guard: a nearby stronger tone (e.g. 55 Hz) puts window side lobes on 50 / 60 Hz
      // that look like small peaks. The candidate must beat everything 1–2 main-lobe widths away.
      let neighborDb = -Infinity;
      for (const m of NEIGHBOR_OFFSETS) {
        for (const sign of [-1, 1]) {
          const f = hz + sign * m * resolutionHz;
          if (f < 15 || targets.some((t) => t !== target && Math.abs(f - t) < exclude)) continue;
          neighborDb = Math.max(neighborDb, dbAt(f));
        }
      }
      const dominant = db - neighborDb >= DOMINANCE_DB;
      const present = localMax && dominant && snrDb >= PRESENT_SNR_DB && Math.abs(hz - target) <= tol;
      return { k, targetHz: target, hz, db, floorDb, snrDb, present };
    });
    const present = fam.harmonics.filter((h) => h.present);
    fam.presentCount = present.length;
    fam.score = present.reduce((s, h) => s + Math.min(40, h.snrDb), 0);
    const top = present.reduce<HumHarmonic | null>((m, h) => (!m || h.snrDb > m.snrDb ? h : m), null);
    fam.topSnrDb = top ? top.snrDb : 0;
    fam.fundamentalHz = top ? top.hz / top.k : 0;
  }
  return { valid: true, rate, windowSec, resolutionHz, families };
}

/**
 * Stability over ~1–2 s of analyses. A mains family counts once its harmonics stay present
 * (in ≥ minPresence of the frames) at a steady frequency (fundamental within ±driftHz).
 * Status: "none" | "possible" (one harmonic) | "likely" (≥ 2 harmonics, ≥ 12 dB).
 * mains: 50 | 60 | "ambiguous" | null.
 */
export class HumTracker {
  windowSec: number;
  minSpanSec: number;
  driftHz: number;
  minPresence: number;
  hist: HumFrame[];
  last: HumResult | null;

  constructor({ windowSec = 1.25, minSpanSec = 1.0, driftHz = 0.3, minPresence = 0.7 } = {}) {
    this.windowSec = windowSec;
    this.minSpanSec = minSpanSec;
    this.driftHz = driftHz;
    this.minPresence = minPresence;
    this.hist = [];
    this.last = null;
    this.reset();
  }

  reset() {
    this.hist = [];
    this.last = null;
  }

  familyStats(F: number, frames: HumFrame[]): HumFamilyStats {
    const fams = frames.map((h) => h.a.families[F]);
    const withHits = fams.filter((f) => f.presentCount >= 1);
    const medFund = median(withHits.map((f) => f.fundamentalHz));
    const stable = withHits.filter((f) => Math.abs(f.fundamentalHz - medFund) <= this.driftHz);
    const harmonics = HARMONICS.map((k, i) => {
      const snr = median(fams.map((f) => f.harmonics[i].snrDb));
      const hzVals = stable.filter((f) => f.harmonics[i].present).map((f) => f.harmonics[i].hz);
      return {
        k,
        targetHz: F * k,
        hz: hzVals.length ? median(hzVals) : F * k,
        snrDb: snr,
        presence: fams.length ? fams.filter((f) => f.harmonics[i].present).length / fams.length : 0,
      };
    });
    return {
      mains: F,
      presence: frames.length ? stable.length / frames.length : 0,
      fundamentalHz: stable.length ? median(stable.map((f) => f.fundamentalHz)) : 0,
      count: stable.length ? median(stable.map((f) => f.presentCount)) : 0,
      topSnrDb: stable.length ? median(stable.map((f) => f.topSnrDb)) : 0,
      score: stable.length ? median(stable.map((f) => f.score)) : 0,
      harmonics,
    };
  }

  update(analysis: HumAnalysis, t: number): HumResult {
    this.hist.push({ t, a: analysis });
    while (this.hist.length && t - this.hist[0].t > this.windowSec + 1e-9) this.hist.shift();
    const frames = this.hist.filter((h) => h.a.valid);
    const span = frames.length ? t - frames[0].t : 0;
    const enough = span >= this.minSpanSec - 1e-9 && frames.length >= 3;

    const stats: Record<number, HumFamilyStats> = { 50: this.familyStats(50, frames), 60: this.familyStats(60, frames) };
    const stableFams = MAINS.filter((F) => enough && stats[F].presence >= this.minPresence);

    let mains: number | "ambiguous" | null = null;
    let main: HumFamilyStats | null = null;
    if (stableFams.length === 1) {
      mains = stableFams[0];
      main = stats[mains];
    } else if (stableFams.length === 2) {
      const [a, b] = [stats[50], stats[60]].sort((x, y) => y.score - x.score);
      main = a;
      mains = a.score >= 2.5 * b.score ? a.mains : "ambiguous";
    }

    let status: HumResult["status"] = "none";
    if (main) {
      const wasLikely = this.last?.status === "likely";
      const strong = main.count >= 2 && main.topSnrDb >= 12 && main.presence >= 0.8;
      status = strong || (wasLikely && main.count >= 2) ? "likely" : "possible";
    }

    const shown = main || [stats[50], stats[60]].sort((x, y) => y.score - x.score)[0];
    this.last = {
      status,
      mains,
      fundamentalHz: main ? main.fundamentalHz : 0,
      levelDb: main ? main.topSnrDb : 0,
      presence: main ? main.presence : 0,
      harmonics: shown.harmonics,
      family: shown.mains,
      families: stats,
      warmingUp: !enough,
    };
    return this.last;
  }
}
