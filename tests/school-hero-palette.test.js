import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import Papa from "papaparse";
import { schoolHeroPalette, schoolHeroSecondaryColor } from "../src/services/schoolHeroPalette.js";

test("the hero keeps the school's exact secondary color and distinguishes similar schools", () => {
  assert.deepEqual(schoolHeroPalette("Oregon", "Ducks"), { color: "#FEE123", lightBacking: false });
  assert.equal(schoolHeroPalette("Michigan", "Wolverines").color, "#FFCB05");
  assert.equal(schoolHeroSecondaryColor("Michigan State", "Spartans"), "#FFFFFF");
  assert.deepEqual(schoolHeroPalette("Michigan State", "Spartans", "#173f35"),
    { color: "#173F35", lightBacking: true });
  assert.deepEqual(schoolHeroPalette("Penn State", "Nittany Lions", "#001E44"),
    { color: "#001E44", lightBacking: true });
  assert.equal(schoolHeroPalette("Penn State", "Nittany Lions"), null);
  assert.notEqual(schoolHeroPalette("Oregon State", "Beavers").color, "#FEE123");
  assert.equal(schoolHeroPalette("Miami"), null);
  assert.equal(schoolHeroPalette("Custom University", "Owls"), null);
  assert.deepEqual(schoolHeroPalette("Purdue", "Boilermakers"), { color: "#000000", lightBacking: true });
});

test("all 136 configured FBS schools have a secondary accent", () => {
  const raw = readFileSync(new URL("../public/logos/fbs_team_colors.csv", import.meta.url), "utf8");
  const rows = Papa.parse(raw, { header: true, skipEmptyLines: true }).data;
  assert.equal(rows.length, 136);
  assert.deepEqual(rows.filter(({ School }) => !schoolHeroSecondaryColor(School)).map(({ School }) => School), []);
});
