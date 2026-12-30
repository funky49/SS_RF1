import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const shell = readFileSync(new URL("../shell.html", import.meta.url), "utf8");
const root = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("shell boot script allow-lists theme and language", () => {
  assert.match(shell, /soundseer\.theme\.v1/);
  assert.match(shell, /soundseer\.lang\.v1/);
  assert.match(shell, /saved === "1960s" \|\| saved === "1970s" \|\| saved === "1980s"/);
  assert.match(shell, /savedLang === "en" \|\| savedLang === "fr" \|\| savedLang === "es" \|\| savedLang === "tlh"/);
  assert.doesNotMatch(shell, /soundseer\.settings\.v1/);
  assert.doesNotMatch(shell, /soundseer\.units\.v1/);
  assert.doesNotMatch(shell, /cdn\.|googleapis|gstatic|unpkg|jsdelivr/i);
});

test("root index.html still redirects to the shipped www app", () => {
  assert.match(root, /url=www\//);
  assert.match(root, /location\.replace\("www\/"/);
});
