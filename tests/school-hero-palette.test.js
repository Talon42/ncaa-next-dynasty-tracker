import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import Papa from "papaparse";
import { decodeTableWithLayout } from "../src/import/decoder/decodeWithLayout.js";
import { parseDb08TableDirectory, sliceDb08TableBytes } from "../src/import/decoder/db08.js";
import { extractDb08ChunksFromDynastySave } from "../src/import/decoder/extractDynastyDb.js";
import { isSeniorBowlTeam } from "../src/domain/games/gameResults.js";
import catalog from "../src/services/teamBrandColors.json" with { type: "json" };
import { schoolHeroPalette, schoolHeroSecondaryColor } from "../src/services/schoolHeroPalette.js";
import { getTeamPalette, pickTeamPrimaryColor, pickTeamRatingAccentColor } from "../src/services/teamColorService.js";

test("the hero uses shared brand colors and falls back from white to primary", () => {
  assert.deepEqual(schoolHeroPalette("West Virginia", "Mountaineers"), { color: "#EAAA00", lightBacking: false });
  assert.deepEqual(schoolHeroPalette("Oregon", "Ducks"), { color: "#FEE123", lightBacking: false });
  assert.equal(schoolHeroPalette("Michigan", "Wolverines").color, "#FFCB05");
  assert.equal(schoolHeroSecondaryColor("Michigan State", "Spartans"), "#FFFFFF");
  assert.deepEqual(schoolHeroPalette("Michigan State", "Spartans"), { color: "#18453B", lightBacking: true });
  assert.deepEqual(schoolHeroPalette("Penn State", "Nittany Lions"), { color: "#041E42", lightBacking: true });
  assert.deepEqual(schoolHeroPalette("Purdue", "Boilermakers"), { color: "#000000", lightBacking: true });
  assert.equal(schoolHeroPalette("Custom University", "Owls"), null);
  assert.notDeepEqual(getTeamPalette("Miami", "Hurricanes"), getTeamPalette("Miami (OH)", "RedHawks"));
  assert.notDeepEqual(getTeamPalette("Oregon"), getTeamPalette("Oregon State"));
  assert.notDeepEqual(getTeamPalette("Houston"), getTeamPalette("Houston Christian"));
  assert.equal(getTeamPalette("Oregon", "Fictional Mascot"), null);
});

test("stored third colors are optional and usable by the shared rating palette", async () => {
  assert.deepEqual(getTeamPalette("West Virginia"), { primary: "#002855", secondary: "#EAAA00", tertiary: null });
  assert.deepEqual(getTeamPalette("Tennessee Volunteers"), { primary: "#FF8200", secondary: "#58595B", tertiary: "#FFFFFF" });
  assert.equal(await pickTeamPrimaryColor("West Virginia Mountaineers"), "#002855");
  assert.equal(await pickTeamRatingAccentColor("West Virginia"), "#EAAA00");
  assert.equal(await pickTeamRatingAccentColor("Northwestern"), null);
});

test("all configured NCAA logo identities and all 136 FBS entries have traceable, distinct team colors", () => {
  const raw = readFileSync(new URL("../public/logos/ncaa_team_logos.csv", import.meta.url), "utf8");
  const teams = Papa.parse(raw, { header: true, skipEmptyLines: true }).data;
  assert.deepEqual(teams.filter(({ name }) => !getTeamPalette(name)).map(({ name }) => name), []);
  assert.equal(catalog.filter(({ level }) => level === "FBS").length, 136);
  const keys = new Map();
  for (const { school, source, aliases = [], colors } of catalog) {
    assert.match(source, /^https:\/\//);
    assert.ok(colors.length >= 2 && colors.length <= 3, school);
    assert.equal(new Set(colors).size, colors.length, school);
    assert.ok(colors.every((color) => /^#[0-9A-F]{6}$/.test(color)), school);
    for (const name of [school, ...aliases]) {
      const key = name.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
      assert.ok(!keys.has(key), `${name} duplicates ${keys.get(key)}`);
      keys.set(key, school);
      assert.deepEqual(getTeamPalette(name), { primary: colors[0], secondary: colors[1], tertiary: colors[2] ?? null });
    }
  }
});

test("real Week 6 school identities get their exact saved-name palette without fuzzy matching", () => {
  const save = readFileSync(new URL("./fixtures/saves/03_week6", import.meta.url));
  const layout = JSON.parse(readFileSync(new URL("../src/import/decoder/layouts/ncaa_next_required_layout.json", import.meta.url)));
  const { db1Bytes } = extractDb08ChunksFromDynastySave(save);
  const team = parseDb08TableDirectory(db1Bytes).byName.get("TEAM");
  const schools = decodeTableWithLayout(sliceDb08TableBytes(db1Bytes, team), layout.tables.TEAM)
    .filter(({ TGID, TDNA }) => TDNA && !isSeniorBowlTeam(TGID));
  assert.ok(schools.length > 200);
  assert.deepEqual(schools.filter(({ TDNA, TMNA }) => !getTeamPalette(TDNA, TMNA)), []);
});
