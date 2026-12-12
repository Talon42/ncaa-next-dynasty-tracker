import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import Papa from "papaparse";
import { schoolHeroPalette } from "../src/services/schoolHeroPalette.js";

test("the hero keeps the school's exact secondary color and distinguishes similar schools", () => {
  assert.deepEqual(schoolHeroPalette("Oregon", "Ducks"), { color: "#FEE123", lightBacking: false });
  assert.equal(schoolHeroPalette("Michigan", "Wolverines").color, "#FFCB05");
  assert.equal(schoolHeroPalette("Michigan State", "Spartans").color, "#FFFFFF");
  assert.notEqual(schoolHeroPalette("Oregon State", "Beavers").color, "#FEE123");
  assert.equal(schoolHeroPalette("Miami"), null);
  assert.equal(schoolHeroPalette("Custom University", "Owls"), null);
  assert.deepEqual(schoolHeroPalette("Purdue", "Boilermakers"), { color: "#000000", lightBacking: true });
});

test("all 136 configured FBS schools have a secondary accent", () => {
  const raw = readFileSync(new URL("../public/logos/fbs_team_colors.csv", import.meta.url), "utf8");
  const rows = Papa.parse(raw, { header: true, skipEmptyLines: true }).data;
  assert.equal(rows.length, 136);
  assert.deepEqual(rows.filter(({ School }) => !schoolHeroPalette(School)).map(({ School }) => School), []);
});
