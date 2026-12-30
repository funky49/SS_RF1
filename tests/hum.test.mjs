import test from "node:test";
import assert from "node:assert/strict";
import { SR, noise, tones, mix } from "./helpers.mjs";
import { analyzeHum, HumTracker, decimateForHum, designLowpass } from "../src/utils/hum.ts";

const WINDOW = 32768;
const STEP_SEC = 0.25;

/** Feed 32768-sample windows every 250 ms (like the app) and collect tracker results. */
function run(signal, sampleRate = SR) {
  const tracker = new HumTracker();
  const out = [];
  for (let end = WINDOW; end <= signal.length; end += Math.round(STEP_SEC * sampleRate)) {
    const t = end / sampleRate;
    out.push({ t, r: tracker.update(analyzeHum(signal.subarray(end - WINDOW, end), sampleRate), t) });
  }
  return out;
}

const final = (results) => results[results.length - 1].r;
const SECS = 3.5;
const bg = (seed = 3, amp = 0.003) => noise(SECS, amp, seed);
const comb = (base, amps, extra = []) => tones(SECS, [...amps.map((amp, i) => ({ hz: base * (i + 1), amp })).filter((p) => p.amp > 0), ...extra]);

test("hum: 50 Hz + harmonics → likely, 50 Hz, strong level, all four harmonics", () => {
  const res = run(mix(comb(50, [0.02, 0.01, 0.006, 0.004]), bg()));
  const r = final(res);
  assert.equal(r.status, "likely");
  assert.equal(r.mains, 50);
  assert.ok(Math.abs(r.fundamentalHz - 50) < 0.05, `f=${r.fundamentalHz}`);
  assert.ok(r.levelDb > 20, `level ${r.levelDb}`);
  assert.deepEqual(r.harmonics.map((h) => h.targetHz), [50, 100, 150, 200]);
  assert.ok(r.harmonics.every((h) => h.snrDb > 10), JSON.stringify(r.harmonics.map((h) => h.snrDb)));
  assert.ok(res.every((x) => x.r.mains !== 60 && x.r.mains !== "ambiguous"), "never 60 / ambiguous");
});

test("hum: 60 Hz + harmonics → likely, 60 Hz; never confused with 50 Hz", () => {
  const res = run(mix(comb(60, [0.02, 0.01, 0.006, 0.004]), bg(4)));
  const r = final(res);
  assert.equal(r.status, "likely");
  assert.equal(r.mains, 60);
  assert.ok(Math.abs(r.fundamentalHz - 60) < 0.05);
  assert.deepEqual(r.harmonics.map((h) => h.targetHz), [60, 120, 180, 240]);
  assert.ok(res.every((x) => x.r.mains !== 50 && x.r.mains !== "ambiguous"), "never 50 / ambiguous");
});

test("hum: very strong hum keeps distinct harmonic levels (floor not lifted by window leakage)", () => {
  const r = final(run(mix(comb(60, [0.05, 0.1, 0.04, 0.02]), bg(22, 0.0005))));
  const snr = r.harmonics.map((h) => h.snrDb);
  assert.ok(Math.abs(snr[1] - snr[3] - 20 * Math.log10(0.1 / 0.02)) < 3, JSON.stringify(snr));
  assert.ok(Math.abs(snr[1] - snr[0] - 20 * Math.log10(0.1 / 0.05)) < 3, JSON.stringify(snr));
  assert.ok(snr[1] > 60, `top SNR ${snr[1]}`);
});

test("hum: needs ~1 s of stability before reporting", () => {
  const res = run(mix(comb(60, [0.02, 0.01, 0.006, 0.004]), bg(5)));
  const first = res.find((x) => x.r.status !== "none");
  assert.ok(first.t - WINDOW / SR >= 0.99, `first report after ${(first.t - WINDOW / SR).toFixed(2)} s of frames`);
});

test("hum: fundamental removed by a phone high-pass (100/150/200 only) → likely 50 Hz", () => {
  const r = final(run(mix(comb(50, [0, 0.01, 0.006, 0.004]), bg(6))));
  assert.equal(r.status, "likely");
  assert.equal(r.mains, 50);
  assert.ok(!r.harmonics[0].presence, "fundamental absent");
});

test("hum: 120/180/240 only → likely 60 Hz", () => {
  const r = final(run(mix(comb(60, [0, 0.01, 0.006, 0.004]), bg(7))));
  assert.equal(r.status, "likely");
  assert.equal(r.mains, 60);
});

test("hum: 100 Hz only → possible (one harmonic), 50 Hz", () => {
  const res = run(mix(tones(SECS, [{ hz: 100, amp: 0.01 }]), bg(8)));
  const r = final(res);
  assert.equal(r.status, "possible");
  assert.equal(r.mains, 50);
  assert.ok(res.every((x) => x.r.status !== "likely"));
});

test("hum: 120 Hz only → possible, 60 Hz", () => {
  const r = final(run(mix(tones(SECS, [{ hz: 120, amp: 0.01 }]), bg(9))));
  assert.equal(r.status, "possible");
  assert.equal(r.mains, 60);
});

test("hum: grid off-nominal (49.8 Hz, 60.2 Hz) still classified correctly", () => {
  const r50 = final(run(mix(comb(49.8, [0.02, 0.01, 0.006]), bg(10))));
  assert.equal(r50.mains, 50);
  assert.ok(Math.abs(r50.fundamentalHz - 49.8) < 0.05, `f=${r50.fundamentalHz}`);
  const r60 = final(run(mix(comb(60.2, [0.02, 0.01, 0.006]), bg(11))));
  assert.equal(r60.mains, 60);
  assert.ok(Math.abs(r60.fundamentalHz - 60.2) < 0.05, `f=${r60.fundamentalHz}`);
});

test("hum: white noise → none", () => {
  for (const seed of [1, 2, 3]) {
    const res = run(noise(SECS, 0.05, seed));
    assert.ok(res.every((x) => x.r.status === "none"), `seed ${seed}`);
  }
});

test("hum: low-frequency rumble (low-passed noise) → none", () => {
  const w = noise(SECS, 0.3, 12);
  const y = new Float32Array(w.length);
  let a = 0;
  let b = 0;
  for (let i = 0; i < w.length; i++) {
    a += 0.01 * (w[i] - a);
    b += 0.01 * (a - b);
    y[i] = b * 10;
  }
  assert.ok(run(y).every((x) => x.r.status === "none"));
});

test("hum: silence → none", () => {
  assert.ok(run(new Float32Array(SR * 2)).every((x) => x.r.status === "none"));
});

test("hum: 55 Hz tone (between 50 and 60) → none", () => {
  const res = run(mix(tones(SECS, [{ hz: 55, amp: 0.03 }, { hz: 110, amp: 0.01 }]), bg(13)));
  assert.ok(res.every((x) => x.r.status === "none"), JSON.stringify(final(res)));
});

for (const [name, partials] of [
  ["440 Hz", [{ hz: 440, amp: 0.05 }]],
  ["1 kHz", [{ hz: 1000, amp: 0.05 }]],
  ["75 Hz", [{ hz: 75, amp: 0.03 }]],
  ["A2 110 Hz with harmonics", [1, 2, 3, 4].map((k) => ({ hz: 110 * k, amp: 0.02 / k }))],
  ["G2 98 Hz with harmonics (near 100/200)", [1, 2, 3].map((k) => ({ hz: 98 * k, amp: 0.02 / k }))],
  ["D3 146.8 Hz (near 150)", [{ hz: 146.8, amp: 0.02 }]],
  ["B3 246.9 Hz (near 240)", [{ hz: 246.9, amp: 0.02 }]],
  ["40 Hz", [{ hz: 40, amp: 0.05 }]],
]) {
  test(`hum: non-hum tone ${name} → none`, () => {
    const res = run(mix(tones(SECS, partials), bg(14)));
    assert.ok(res.every((x) => x.r.status === "none"), JSON.stringify(final(res).families[50].harmonics.map((h) => h.snrDb)));
  });
}

test("hum: near-miss tones 3–5 Hz off each mains harmonic → none", () => {
  for (const hz of [45, 53, 57, 63, 65, 95, 105, 115, 125, 145, 155, 175, 185, 195, 205, 235, 245]) {
    const res = run(mix(tones(SECS, [{ hz, amp: 0.03 }]), bg(20)));
    assert.ok(res.every((x) => x.r.status === "none"), `${hz} Hz → ${final(res).status} ${final(res).mains}`);
  }
});

test("hum: 60 Hz hum still found under loud music-like tones", () => {
  const music = tones(SECS, [{ hz: 220, amp: 0.1 }, { hz: 330, amp: 0.08 }, { hz: 440, amp: 0.1 }, { hz: 554, amp: 0.05 }]);
  const r = final(run(mix(comb(60, [0.004, 0.006, 0.003, 0.002]), music, bg(21))));
  assert.equal(r.mains, 60);
  assert.equal(r.status, "likely");
});

test("hum: gliding tone through 50–60 Hz (unstable) → never likely", () => {
  const glide = tones(SECS, [{ hz: 1, amp: 0.03 }, { hz: 2, amp: 0.015 }], (t) => 46 + 5 * t);
  const res = run(mix(glide, bg(15)));
  assert.ok(res.every((x) => x.r.status !== "likely"));
});

test("hum: both 50 and 60 Hz combs at similar strength → ambiguous", () => {
  const r = final(run(mix(comb(50, [0.02, 0.01, 0.006]), comb(60, [0.02, 0.01, 0.006]), bg(16))));
  assert.equal(r.mains, "ambiguous");
  assert.notEqual(r.status, "none");
});

test("hum: works at 44.1 kHz (fake mic / many phones)", () => {
  const sr = 44100;
  const n = Math.round(SECS * sr);
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    x[i] = 0.01 * Math.sin(2 * Math.PI * 120 * t) + 0.006 * Math.sin(2 * Math.PI * 180 * t) + 0.004 * Math.sin(2 * Math.PI * 240 * t);
  }
  const r = final(run(mix(x, noise(n / SR, 0.003, 17).subarray(0, n)), sr));
  assert.equal(r.mains, 60);
  assert.equal(r.status, "likely");
});

test("hum: decimation low-pass rejects content that would alias onto 60 Hz", () => {
  // 2940 Hz aliases to 60 Hz after decimating 48 kHz by 16 (3000 Hz) without a filter.
  const res = run(mix(tones(SECS, [{ hz: 2940, amp: 0.2 }, { hz: 3060, amp: 0.2 }]), bg(18)));
  assert.ok(res.every((x) => x.r.status === "none"));
  const h = designLowpass(SR, 700, 257);
  assert.ok(Math.abs(h.reduce((s, v) => s + v, 0) - 1) < 1e-9, "unity DC gain");
  assert.ok(decimateForHum(new Float32Array(WINDOW), SR).rate === 3000);
});
