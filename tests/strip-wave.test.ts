import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { STRIP_DISPLAY_GAIN } from "../src/utils/stripWave.ts";

test("strip display gain is fixed and drawing clamps to the canvas", () => {
  const src = readFileSync(new URL("../src/utils/stripWave.ts", import.meta.url), "utf8");
  assert.equal(STRIP_DISPLAY_GAIN, 8);
  assert.match(src, /STRIP_DISPLAY_GAIN/);
  assert.match(src, /Math\.max\(0, Math\.min\(h - 1,/);
  assert.doesNotMatch(src, /auto[- ]?gain|peakHold|rms/i);
});

test("strip drawing stays independent of meter math", () => {
  const engine = readFileSync(new URL("../src/utils/audioEngine.ts", import.meta.url), "utf8");
  const meters = readFileSync(new URL("../src/utils/dataReadouts.ts", import.meta.url), "utf8");
  assert.doesNotMatch(engine, /STRIP_DISPLAY_GAIN/);
  assert.doesNotMatch(meters, /STRIP_DISPLAY_GAIN/);
});
