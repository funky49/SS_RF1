import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("phone DATA CSS locks card heights, shrinks type, and puts hum last", () => {
  const css = readFileSync(new URL("../src/styles/app.css", import.meta.url), "utf8");
  const start = css.indexOf("@media (max-width: 699px) {\n  #panel-data .metric-value");
  assert.notEqual(start, -1);
  const phone = css.slice(start, css.indexOf("/* GRAPH */", start));
  assert.match(phone, /#panel-data \.metric-value,\s*#panel-data #m-loudness \{ font-size: 1\.1rem; \}/);
  assert.match(phone, /min-height: calc\(2 \* 1\.3em\);/);
  assert.match(phone, /min-height: 59\.1px;/);
  assert.match(phone, /min-height: 170\.8px;/);
  assert.match(phone, /min-height: 214\.8px;/);
  assert.match(phone, /data-sort="priority"\] \.metric-hum,\s*#panel-data \.metrics-grid\[data-sort="meter"\] \.metric-hum \{ order: 9; \}/);
});
