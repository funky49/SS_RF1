/**
 * Pure helpers for GRAPH extras: XY/Lissajous, band scopes, vectors, particles, ASCII.
 * No DOM / Web Audio — unit tested from Node.
 */

import { BANDS, toFloatSamples } from "./metrics.js";
import { sampleAt, findRisingTrigger, hysteresisFor, clamp } from "./scope.js";

/** Max particles on phone-class hardware. */
export const MAX_PARTICLES = 180;
/** History samples kept for XY phosphor polyline (pairs of x,y). */
export const XY_TRAIL_MAX = 480;
/** Delay range for delayed-mono Lissajous (ms). */
export const XY_DELAY_MS_MIN = 0.2;
export const XY_DELAY_MS_MAX = 40;
export const DEFAULT_XY_DELAY_MS = 5;

export const ASCII_RAMP = " .:-=+*#%@";

/** Delay in samples for a given ms at sampleRate. */
export function delaySamples(delayMs, sampleRate) {
  return Math.max(1, Math.round((clamp(delayMs, XY_DELAY_MS_MIN, XY_DELAY_MS_MAX) * sampleRate) / 1000));
}

/**
 * Build XY points from mono time data with a delay (Lissajous).
 * Optional `yData` uses a second channel when stereo is available.
 * Returns { xs, ys, n } into optional preallocated buffers.
 */
export function xyPoints(xData, delaySamp, { yData = null, step = 1, xs, ys } = {}) {
  const x = toFloatSamples(xData);
  const ySrc = yData ? toFloatSamples(yData) : x;
  const nAvail = Math.min(x.length, ySrc.length);
  const d = Math.min(Math.max(1, delaySamp | 0), Math.max(1, nAvail - 1));
  const count = Math.max(0, Math.floor((nAvail - d) / step));
  const outX = xs && xs.length >= count ? xs : new Float32Array(count);
  const outY = ys && ys.length >= count ? ys : new Float32Array(count);
  for (let i = 0, k = 0; k < count; i += step, k++) {
    outX[k] = x[i];
    outY[k] = ySrc[i + d];
  }
  return { xs: outX, ys: outY, n: count, delaySamples: d };
}

/** Mean magnitude (0..1) of FFT bins overlapping [minHz, maxHz]. */
export function bandLevel(freq, binHz, minHz, maxHz) {
  if (!freq?.length || !(binHz > 0)) return 0;
  const i0 = Math.max(0, Math.floor(minHz / binHz));
  const i1 = Math.min(freq.length - 1, Math.ceil(maxHz / binHz));
  if (i1 < i0) return 0;
  let sum = 0;
  let n = 0;
  for (let i = i0; i <= i1; i++) {
    sum += freq[i];
    n++;
  }
  return n ? sum / n / 255 : 0;
}

/** Per-BANDS levels (0..1) plus overall mean. */
export function bandLevels(freq, binHz, bands = BANDS) {
  const levels = bands.map((b) => bandLevel(freq, binHz, b.min, b.max));
  let sum = 0;
  for (const v of levels) sum += v;
  return { levels, overall: levels.length ? sum / levels.length : 0 };
}

/**
 * Spectrum-driven rose / polygon radii: one radius per band, scaled by overall level.
 * `petals` defaults to band count; rotation is radians from low-band dominance.
 */
export function vectorRose(levels, overall, { petals, base = 0.35, span = 0.55 } = {}) {
  const n = petals || levels.length || 1;
  const radii = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const e = levels[i % levels.length] || 0;
    radii[i] = base + e * span * (0.45 + overall);
  }
  let rot = 0;
  for (let i = 0; i < levels.length; i++) rot += levels[i] * (i + 1);
  rot *= 0.35;
  return { radii, rotation: rot, overall };
}

/** Map magnitude 0..1 to an ASCII ramp character. */
export function asciiChar(mag01, ramp = ASCII_RAMP) {
  if (!(mag01 > 0)) return ramp[0];
  const t = clamp(mag01, 0, 1);
  return ramp[Math.min(ramp.length - 1, Math.floor(t * (ramp.length - 1)))];
}

/**
 * Build a text grid of spectrum magnitudes. Columns = frequency (low→high left→right);
 * rows fill from the bottom up to the column's magnitude (classic ASCII spectrum).
 * Returns string[] of length `rows` (top row first).
 */
export function asciiSpectrum(freq, binHz, minHz, maxHz, cols, rows, ramp = ASCII_RAMP) {
  const span = Math.max(1e-6, maxHz - minHz);
  const heights = new Float32Array(cols);
  for (let c = 0; c < cols; c++) {
    const f0 = minHz + (c / cols) * span;
    const f1 = minHz + ((c + 1) / cols) * span;
    const i0 = Math.max(0, Math.floor(f0 / binHz));
    const i1 = Math.min(freq.length - 1, Math.ceil(f1 / binHz));
    let m = 0;
    for (let i = i0; i <= i1; i++) if (freq[i] > m) m = freq[i];
    heights[c] = m / 255;
  }
  const lines = new Array(rows);
  for (let r = 0; r < rows; r++) {
    // row 0 = top; fill cell if column height reaches this row from the bottom
    const threshold = (rows - r) / rows;
    let line = "";
    for (let c = 0; c < cols; c++) {
      const h = heights[c];
      if (h >= threshold) {
        // Tip of the column uses a brighter glyph; body uses mid ramp.
        const tip = h < threshold + 1 / rows;
        line += tip ? asciiChar(Math.min(1, 0.55 + h * 0.45), ramp) : asciiChar(Math.min(1, 0.35 + h * 0.4), ramp);
      } else {
        line += ramp[0];
      }
    }
    lines[r] = line;
  }
  return lines;
}

/**
 * Seed / update a capped particle field. Each particle belongs to a band; loudness and
 * frequency push radius and speed. Mutates `particles` in place.
 */
export function updateParticleField(particles, levels, overall, dtMs, {
  maxCount = MAX_PARTICLES,
  bands = BANDS,
} = {}) {
  const dt = Math.min(0.05, Math.max(0.001, dtMs / 1000));
  const target = Math.min(maxCount, Math.max(24, Math.round(40 + overall * (maxCount - 40))));
  while (particles.length < target) {
    const bi = particles.length % bands.length;
    particles.push({
      band: bi,
      a: Math.random() * Math.PI * 2,
      r: 0.15 + Math.random() * 0.55,
      spin: (Math.random() - 0.5) * 2,
      life: Math.random(),
    });
  }
  while (particles.length > target) particles.pop();

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    const e = levels[p.band] || 0;
    const bloom = 0.35 + e * 1.4 + overall * 0.6;
    p.a += (p.spin * 0.4 + (e - 0.2) * 1.2) * dt * 6;
    p.r += (bloom * (0.25 + (p.band + 1) / (bands.length + 1)) - p.r) * Math.min(1, dt * 4);
    p.life = clamp(p.life + (e - 0.25) * dt * 2, 0.05, 1);
  }
  return particles;
}

/**
 * Shared rising-edge trigger index for multi-band scopes (same rules as the main scope).
 * Returns fractional index or -1.
 */
export function sharedBandTrigger(data, level = 0, gain = 1) {
  const x = toFloatSamples(data);
  return findRisingTrigger(x, level, hysteresisFor(gain), 0, x.length - 1);
}

/**
 * Extract a short triggered window of floats for one band-scoped cell.
 * When triggerIndex < 0, uses the end of the buffer (auto free-run).
 */
export function bandScopeWindow(data, triggerIndex, spanSamples, preSamples = spanSamples * 0.1) {
  const x = toFloatSamples(data);
  const span = Math.max(8, spanSamples);
  const pre = clamp(preSamples, 0, span);
  const start = triggerIndex >= 0 ? triggerIndex - pre : x.length - span;
  const out = new Float32Array(Math.ceil(span));
  for (let i = 0; i < out.length; i++) out[i] = sampleAt(x, start + i);
  return out;
}

/** Downsample a float window to `cols` min/max columns for tiny scopes. */
export function scopeColumns(samples, cols) {
  const n = samples.length;
  const out = new Float32Array(cols * 2);
  if (!n || cols < 1) return out;
  for (let c = 0; c < cols; c++) {
    const a = Math.floor((c / cols) * n);
    const b = Math.max(a + 1, Math.floor(((c + 1) / cols) * n));
    let lo = samples[a];
    let hi = lo;
    for (let i = a; i < b && i < n; i++) {
      const v = samples[i];
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    out[c * 2] = lo;
    out[c * 2 + 1] = hi;
  }
  return out;
}

export { clamp, sampleAt };
