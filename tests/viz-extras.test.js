import test from "node:test";
import assert from "node:assert/strict";
import {
  delaySamples,
  xyPoints,
  bandLevel,
  bandLevels,
  vectorRose,
  asciiChar,
  asciiSpectrum,
  updateParticleField,
  sharedBandTrigger,
  bandScopeWindow,
  scopeColumns,
  MAX_PARTICLES,
  ASCII_RAMP,
  DEFAULT_XY_DELAY_MS,
} from "../www/js/viz-extras.js";
import { BANDS } from "../www/js/metrics.js";

const SR = 48000;

function sine(freq, n = 2048, amp = 0.5) {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = amp * Math.sin((2 * Math.PI * freq * i) / SR);
  return out;
}

test("delaySamples clamps and converts ms", () => {
  assert.equal(delaySamples(DEFAULT_XY_DELAY_MS, SR), Math.round((5 * SR) / 1000));
  assert.ok(delaySamples(0, SR) >= 1);
  assert.ok(delaySamples(999, SR) <= Math.round((40 * SR) / 1000));
});

test("xyPoints: delayed mono is phase-shifted copy", () => {
  const data = sine(440);
  const d = 48;
  const { xs, ys, n, delaySamples: ds } = xyPoints(data, d, { step: 4 });
  assert.equal(ds, d);
  assert.ok(n > 100);
  // ys[k] ≈ xs[k] delayed: compare mid sample against source at i+d
  const k = 10;
  const i = k * 4;
  assert.ok(Math.abs(xs[k] - data[i]) < 1e-9);
  assert.ok(Math.abs(ys[k] - data[i + d]) < 1e-9);
});

test("xyPoints: stereo yData path", () => {
  const x = sine(200);
  const y = sine(300);
  const { ys, n } = xyPoints(x, 10, { yData: y, step: 8 });
  assert.ok(n > 0);
  assert.ok(Math.abs(ys[0] - y[10]) < 1e-9);
});

test("bandLevel / bandLevels average bin magnitudes", () => {
  const binHz = 10;
  const freq = new Uint8Array(200);
  for (let i = 6; i <= 25; i++) freq[i] = 128; // 60–250 Hz ≈ Bass
  const bass = BANDS.find((b) => b.name === "Bass");
  const lvl = bandLevel(freq, binHz, bass.min, bass.max);
  assert.ok(lvl > 0.4 && lvl < 0.6, `lvl=${lvl}`);
  const { levels, overall } = bandLevels(freq, binHz);
  assert.equal(levels.length, BANDS.length);
  assert.ok(overall > 0);
  assert.ok(levels[1] > levels[0]);
});

test("vectorRose radii grow with energy; rotation responds to bands", () => {
  const quiet = vectorRose([0, 0, 0, 0, 0, 0, 0], 0);
  const loud = vectorRose([1, 0.8, 0.5, 0.2, 0, 0, 0], 0.7);
  assert.equal(quiet.radii.length, 7);
  assert.ok(loud.radii[0] > quiet.radii[0]);
  assert.ok(loud.rotation > quiet.rotation);
});

test("asciiChar / asciiSpectrum fill a high-contrast grid", () => {
  assert.equal(asciiChar(0), ASCII_RAMP[0]);
  assert.equal(asciiChar(1), ASCII_RAMP[ASCII_RAMP.length - 1]);
  const freq = new Uint8Array(512);
  for (let i = 0; i < freq.length; i++) freq[i] = i % 40 === 0 ? 255 : 10;
  const lines = asciiSpectrum(freq, 46.875, 20, 20000, 40, 12);
  assert.equal(lines.length, 12);
  assert.equal(lines[0].length, 40);
  // Bottom rows should be denser than the top for peaked spectra
  const bottom = lines[lines.length - 1].replace(/ /g, "").length;
  const top = lines[0].replace(/ /g, "").length;
  assert.ok(bottom >= top);
  assert.ok(lines.some((l) => /[-=+*#%@]/.test(l)));
});

test("updateParticleField caps count and mutates in place", () => {
  const particles = [];
  const levels = BANDS.map((_, i) => (i === 0 ? 0.9 : 0.1));
  updateParticleField(particles, levels, 0.8, 16);
  assert.ok(particles.length <= MAX_PARTICLES);
  assert.ok(particles.length >= 24);
  const before = particles.length;
  updateParticleField(particles, levels.map(() => 0.01), 0.05, 16);
  assert.ok(particles.length <= before);
  assert.ok(particles.length <= MAX_PARTICLES);
});

test("sharedBandTrigger + bandScopeWindow + scopeColumns", () => {
  const data = sine(440, 4096, 0.6);
  const trig = sharedBandTrigger(data, 0, 1);
  assert.ok(trig >= 0);
  const win = bandScopeWindow(data, trig, 200, 20);
  assert.equal(win.length, 200);
  const cols = scopeColumns(win, 32);
  assert.equal(cols.length, 64);
  let saw = false;
  for (let i = 0; i < 32; i++) {
    if (cols[i * 2 + 1] - cols[i * 2] > 0.2) saw = true;
  }
  assert.ok(saw, "columns should capture amplitude");
});
