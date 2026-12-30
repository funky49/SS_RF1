import test from "node:test";
import assert from "node:assert/strict";
import { SR, noise, tones, mix, toBytes } from "./helpers.mjs";
import {
  estimatePitch,
  hzToNote,
  rmsFromTime,
  peakFromTime,
  zcrFromTime,
  spectralCentroid,
  relativeDb,
  parseZoom,
  VOICE_TYPES,
  findEcho,
  DoseMeter,
  BpmTracker,
} from "../src/utils/metrics.ts";

const N = 4096;
const win = (sig, n = N, offset = 1000) => sig.subarray(offset, offset + n);
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ""} got ${a}, want ${b} ±${tol}`);

for (const hz of [40, 60, 110, 440, 1000]) {
  test(`pitch: ${hz} Hz sine (float, 4096 @ 48 kHz)`, () => {
    const p = estimatePitch(win(tones(0.2, [{ hz, amp: 0.3 }])), SR);
    near(p.hz, hz, hz * 0.005);
    assert.ok(p.confidence > 0.9, `confidence ${p.confidence}`);
  });
}

test("pitch: 40 Hz also works at 44.1 kHz", () => {
  const n = 4096;
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = 0.3 * Math.sin((2 * Math.PI * 40 * i) / 44100);
  near(estimatePitch(x, 44100).hz, 40, 0.3);
});

test("pitch: low-frequency-dominated signal does not report sampleRate/minLag (old ~1520 Hz bug)", () => {
  const sig = mix(tones(0.2, [{ hz: 40, amp: 0.4 }, { hz: 1200, amp: 0.02 }]), noise(0.2, 0.003, 4));
  const p = estimatePitch(win(sig), SR);
  near(p.hz, 40, 0.5);
});

test("pitch: byte (8-bit) input still finds 60 Hz", () => {
  const sig = tones(0.2, [{ hz: 60, amp: 0.3 }]);
  near(estimatePitch(toBytes(sig, 1000, 1000 + N), SR).hz, 60, 0.5);
});

test("pitch: two-tone 40 + 60 Hz reports the shared 20 Hz period, never a high bogus value", () => {
  const p = estimatePitch(win(tones(0.2, [{ hz: 40, amp: 0.3 }, { hz: 60, amp: 0.3 }])), SR);
  near(p.hz, 20, 0.3);
});

test("pitch: harmonic-rich 110 Hz (sawtooth-like) does not jump an octave", () => {
  const partials = [1, 2, 3, 4, 5, 6].map((k) => ({ hz: 110 * k, amp: 0.3 / k }));
  near(estimatePitch(win(tones(0.2, partials)), SR).hz, 110, 0.6);
});

test("pitch: missing-fundamental 200 Hz (partials 400, 600, 800) reports 200 Hz", () => {
  const partials = [2, 3, 4].map((k) => ({ hz: 200 * k, amp: 0.2 }));
  near(estimatePitch(win(tones(0.2, partials)), SR).hz, 200, 1);
});

test("pitch: white noise returns 0", () => {
  for (const seed of [1, 2, 3, 4, 5]) assert.equal(estimatePitch(noise(0.1, 0.2, seed), SR).hz, 0, `seed ${seed}`);
});

test("pitch: low-passed (rumble-like) noise returns 0", () => {
  const w = noise(0.2, 0.3, 9);
  const y = new Float32Array(w.length);
  let a = 0;
  let b = 0;
  for (let i = 0; i < w.length; i++) {
    a += 0.02 * (w[i] - a);
    b += 0.02 * (a - b);
    y[i] = b * 20;
  }
  assert.equal(estimatePitch(win(y), SR).hz, 0);
});

test("pitch: silence and DC return 0", () => {
  assert.equal(estimatePitch(new Float32Array(N), SR).hz, 0);
  assert.equal(estimatePitch(new Float32Array(N).fill(0.4), SR).hz, 0);
  assert.equal(estimatePitch(new Uint8Array(N).fill(128), SR).hz, 0);
});

test("pitch: respects the min/max range", () => {
  const x = win(tones(0.2, [{ hz: 3000, amp: 0.3 }]));
  assert.equal(estimatePitch(x, SR, 20, 2000).hz, 0, "above maxHz");
  near(estimatePitch(x, SR, 20, 4000).hz, 3000, 15);
});

test("hzToNote: A4, low E1", () => {
  assert.deepEqual([hzToNote(440).name, hzToNote(440).octave, hzToNote(440).cents], ["A", 4, 0]);
  assert.equal(hzToNote(41.2).name + hzToNote(41.2).octave, "E1");
  assert.equal(hzToNote(0).name, "—");
});

test("rms / peak: float and byte input agree", () => {
  const sig = win(tones(0.2, [{ hz: 440, amp: 0.5 }]));
  near(rmsFromTime(sig), 0.5 / Math.SQRT2, 0.002);
  near(peakFromTime(sig), 0.5, 0.002);
  near(rmsFromTime(toBytes(sig, 0, N)), 0.5 / Math.SQRT2, 0.01);
});

test("zcr: ~2·f/sr for a tone, ~0 for byte-path silence with LSB flicker and DC", () => {
  near(zcrFromTime(win(tones(0.2, [{ hz: 1000, amp: 0.3 }]))), 2000 / SR, 0.002);
  const flicker = new Uint8Array(N).map((_, i) => (i % 3 ? 128 : 127));
  assert.equal(zcrFromTime(flicker), 0);
  const dc = win(tones(0.2, [{ hz: 500, amp: 0.2 }])).map((v) => v + 0.5);
  near(zcrFromTime(dc), 1000 / SR, 0.002);
});

test("spectral centroid: dB spectrum with one strong 1 kHz bin → ~1 kHz", () => {
  const bins = 2048;
  const binHz = SR / 4096;
  const db = new Float32Array(bins).fill(-150);
  const k = Math.round(1000 / binHz);
  db[k] = -10;
  near(spectralCentroid(db, SR, 4096), k * binHz, 60);
  db.fill(-Infinity);
  assert.equal(spectralCentroid(db, SR, 4096), 0);
});

test("relativeDb never returns NaN", () => {
  assert.equal(relativeDb(NaN), -80);
  assert.equal(relativeDb(0), -80);
  near(relativeDb(1), 94, 1e-9);
});

test("VOICE_TYPES cover the singing ranges", () => {
  assert.deepEqual(
    VOICE_TYPES.map((v) => [v.name, v.min, v.max]),
    [
      ["Bass", 82, 330],
      ["Baritone", 98, 392],
      ["Tenor", 131, 523],
      ["Alto", 175, 698],
      ["Mezzo-soprano", 220, 880],
      ["Soprano", 262, 1047],
    ],
  );
});

test("parseZoom falls back on bad input", () => {
  assert.deepEqual(parseZoom("20-80"), { minHz: 20, maxHz: 80 });
  assert.deepEqual(parseZoom("60-2800"), { minHz: 60, maxHz: 2800 });
  assert.deepEqual(parseZoom("bogus"), { minHz: 20, maxHz: 20000 });
  assert.deepEqual(parseZoom(undefined), { minHz: 20, maxHz: 20000 });
});

function clap(n, at, amp, sr = SR) {
  const out = new Float32Array(n);
  let s = 11;
  for (let i = 0; i < Math.round(0.004 * sr); i++) {
    s = (s * 1103515245 + 12345) >>> 0;
    const env = Math.exp(-i / (0.0008 * sr));
    if (at + i < n) out[at + i] += amp * env * ((s / 4294967296) * 2 - 1);
  }
  return out;
}

test("findEcho: clap + echo 20 ms later", () => {
  const n = 4096;
  const sig = mix(clap(n, 200, 0.8), clap(n, 200 + Math.round(0.02 * SR), 0.35), noise(n / SR, 0.002, 3));
  const e = findEcho(sig, SR);
  assert.ok(e, "echo found");
  near(e.delaySec, 0.02, 0.0015);
});

test("findEcho: lone clap → no echo", () => {
  const n = 4096;
  assert.equal(findEcho(mix(clap(n, 200, 0.8), noise(n / SR, 0.002, 5)), SR), null);
});

test("DoseMeter: quiet time adds ~0 dose; 85 dB for 1 h ≈ 12.5 %; long gaps skipped", () => {
  const d = new DoseMeter();
  d.start(0);
  let t = 0;
  for (let i = 0; i < 3600; i++) d.feed(60, (t += 1000));
  assert.ok(d.summary(60).dosePct < 0.01, `quiet dose ${d.summary(60).dosePct}`);
  d.reset();
  d.start(0);
  t = 0;
  for (let i = 0; i < 3600; i++) d.feed(85, (t += 1000));
  near(d.summary(85).dosePct, 12.5, 0.01);
  const before = d.summary(85).dosePct;
  d.feed(100, t + 600000);
  assert.equal(d.summary(100).dosePct, before, "10 min gap not counted");
  near(d.summary(85).hours, 1, 1e-6);
});

test("DoseMeter: +3 dB doubles the rate", () => {
  const d = new DoseMeter();
  d.start(0);
  for (let i = 1; i <= 3600; i++) d.feed(88, i * 1000);
  near(d.summary(88).dosePct, 25, 0.01);
});

test("BpmTracker: taps at 120 BPM; a long pause starts a new sequence", () => {
  const b = new BpmTracker();
  for (let i = 0; i < 6; i++) b.tap(i * 500);
  assert.equal(b.tapBpm(), 120);
  b.tap(2500 + 60000);
  b.tap(2500 + 60000 + 600);
  assert.equal(b.tapBpm(), 100);
});

test("BpmTracker: onsets older than the window are dropped", () => {
  const b = new BpmTracker();
  const quiet = new Uint8Array(2048);
  const loud = new Uint8Array(2048).fill(200);
  let t = 0;
  for (let beat = 0; beat < 8; beat++) {
    b.feed(loud, t);
    b.feed(quiet, t + 100);
    t += 500;
  }
  assert.equal(b.autoBpm(), 120);
  b.feed(quiet, t + 30000);
  assert.equal(b.autoBpm(), 0);
});
