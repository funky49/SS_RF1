import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const dataPage = readFileSync(new URL("../src/pages/DataPage.tsx", import.meta.url), "utf8");
const metricCard = readFileSync(new URL("../src/components/MetricCard.tsx", import.meta.url), "utf8");
const readouts = readFileSync(new URL("../src/utils/dataReadouts.ts", import.meta.url), "utf8");
const trace = readFileSync(new URL("../src/utils/pitchTrace.ts", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/styles/app.css", import.meta.url), "utf8");
const wwwMain = readFileSync(new URL("../www/js/main.js", import.meta.url), "utf8");
const wwwHtml = readFileSync(new URL("../www/index.html", import.meta.url), "utf8");

test("React DATA pitch card keeps canvas id pitch-trace under the note", () => {
  assert.match(dataPage, /valueId="m-pitch" holdId="m-note"/);
  assert.match(dataPage, /<canvas id="pitch-trace" width=\{320\} height=\{56\} aria-hidden="true" \/>/);
  assert.match(metricCard, /\{children\}/);
  assert.match(wwwHtml, /<canvas id="pitch-trace" width="320" height="56" aria-hidden="true"><\/canvas>/);
});

test("React pitch trace matches shipped length, gap, span, and mic-off clear", () => {
  assert.match(trace, /PITCH_TRACE_LEN/);
  assert.match(readFileSync(new URL("../src/config.ts", import.meta.url), "utf8"), /export const PITCH_TRACE_LEN = 180/);
  assert.match(wwwMain, /const PITCH_TRACE_LEN = 180/);
  assert.match(trace, /if \(!\(hz > 0\)\)/);
  assert.match(trace, /const minSpan = 8/);
  assert.match(wwwMain, /const minSpan = 8/);
  assert.match(readouts, /pushPitchTrace\(pitch\.hz\)/);
  assert.match(readouts, /clearPitchTrace\(\)/);
  assert.match(css, /#pitch-trace/);
  assert.match(css, /height: 48px/);
});
