import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("band buttons keep the full label and can split a compound name", () => {
  const src = readFileSync(new URL("../src/components/BandZoom.tsx", import.meta.url), "utf8");
  assert.match(src, /band-btn-full/);
  assert.match(src, /band-btn-split/);
  assert.match(src, /split\(\/\[\\s-\]\+\//);
  assert.match(src, /band-btn-range/);
});

test("phone band CSS hides the range and keeps one content-sized row", () => {
  const css = readFileSync(new URL("../src/styles/app.css", import.meta.url), "utf8");
  const start = css.indexOf("@media (max-width: 799px)");
  const phone = css.slice(start, css.indexOf(".graph-stage.fullscreen", start));
  assert.match(phone, /\.band-btn-range \{ display: none; \}/);
  assert.match(phone, /\.band-zoom \{\s*flex-wrap: nowrap;/);
  assert.match(phone, /flex: 0 0 auto;/);
  assert.match(phone, /height: var\(--touch-target-min\);/);
  assert.doesNotMatch(phone, /calc\(25% - 0\.3rem\)/);
  assert.doesNotMatch(css, /\.band-btn \{\s*flex: 1 1 calc\(25%/);
});
