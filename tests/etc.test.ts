import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DEFAULT_TOOL, TOYLAB_IDS, TOOL_IDS, TOOLS_IDS } from "../src/config.ts";
import { isToolId } from "../src/utils/toys.ts";

test("tool ids match the shipped Tools and Toylab groups", () => {
  assert.deepEqual([...TOOLS_IDS], ["info", "sounds", "flashbang", "room", "rpm", "dose", "pitch"]);
  assert.deepEqual([...TOYLAB_IDS], ["mosquito", "aircraft", "leak", "bpm", "periodicity"]);
  assert.equal(DEFAULT_TOOL, "info");
  assert.equal(TOOL_IDS.length, 12);
  assert.equal(isToolId("leak"), true);
  assert.equal(isToolId("mosquito"), true);
  assert.equal(isToolId("nope"), false);
});

test("React ETC page keeps the toys panel, settings row, and tool ids", () => {
  const page = readFileSync(new URL("../src/pages/EtcPage.tsx", import.meta.url), "utf8");
  const nav = readFileSync(new URL("../src/components/ToolNav.tsx", import.meta.url), "utf8");
  const tabs = readFileSync(new URL("../src/components/TabBar.tsx", import.meta.url), "utf8");
  assert.match(page, /id="panel-toys"/);
  assert.match(page, /SettingsPanel/);
  assert.ok(page.indexOf("toys-layout") < page.indexOf("<SettingsPanel"));
  assert.doesNotMatch(page, /shell\.pending/);
  assert.match(nav, /tools\.title/);
  assert.match(nav, /tools\.toylab/);
  assert.match(tabs, /TAB_TOYS/);
  assert.match(tabs, /nav\.tools/);
  for (const id of TOOL_IDS) {
    assert.match(page, new RegExp(`"${id}"`));
  }
});
