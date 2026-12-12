import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import Papa from "papaparse";
import { decodeTableWithLayout } from "../src/import/decoder/decodeWithLayout.js";
import { parseDb08TableDirectory, sliceDb08TableBytes } from "../src/import/decoder/db08.js";
import { extractDb08ChunksFromDynastySave } from "../src/import/decoder/extractDynastyDb.js";
import { isSeniorBowlTeam } from "../src/domain/games/gameResults.js";
import catalog from "../src/services/teamBrandColors.json" with { type: "json" };
import { schoolHeroColors, schoolHeroSecondaryColor } from "../src/services/schoolHeroPalette.js";
import { getTeamPalette, pickTeamPrimaryColor, pickTeamRatingAccentColor } from "../src/services/teamColorService.js";

test("the hero uses shared brand colors and falls back from white to primary", () => {
  assert.equal(schoolHeroColors("West Virginia", "Mountaineers").accent, "#EAAA00");
  assert.equal(schoolHeroColors("Oregon", "Ducks").accent, "#FEE123");
  assert.equal(schoolHeroColors("Michigan", "Wolverines").accent, "#FFCB05");
  assert.equal(schoolHeroSecondaryColor("Michigan State", "Spartans"), "#FFFFFF");
  assert.equal(schoolHeroColors("Purdue", "Boilermakers").accent, "#CEB888");
  assert.equal(schoolHeroColors("Custom University", "Owls").accent, null);
  assert.notDeepEqual(getTeamPalette("Miami", "Hurricanes"), getTeamPalette("Miami (OH)", "RedHawks"));
  assert.notDeepEqual(getTeamPalette("Oregon"), getTeamPalette("Oregon State"));
  assert.notDeepEqual(getTeamPalette("Houston"), getTeamPalette("Houston Christian"));
  assert.equal(getTeamPalette("Oregon", "Fictional Mascot"), null);
});

test("only the shared hero swaps a light primary and dark accent", async () => {
  assert.deepEqual(schoolHeroColors("Georgia Tech", "Yellow Jackets"), { gradient: "#003057", accent: "#B3A369" });
  assert.deepEqual(schoolHeroColors("Oregon", "Ducks"), { gradient: "#154733", accent: "#FEE123" });
  assert.equal(await pickTeamPrimaryColor("Georgia Tech"), "#B3A369");
  assert.equal(getTeamPalette("Georgia Tech").secondary, "#003057");
});

test("the hero moves black accents to the gradient and preserves existing black gradients", () => {
  assert.deepEqual(schoolHeroColors("Cincinnati", "Bearcats"), { gradient: "#000000", accent: "#E00122" });
  assert.deepEqual(schoolHeroColors("Missouri", "Tigers"), { gradient: "#000000", accent: "#F1B82D" });
  assert.deepEqual(getTeamPalette("Cincinnati"), { primary: "#E00122", secondary: "#000000", tertiary: "#FFFFFF" });
});

test("the hero tries a distinct tertiary before falling back to the primary", () => {
  assert.deepEqual(schoolHeroColors("Syracuse", "Orange"), { gradient: "#000E54", accent: "#F76900" });
  assert.deepEqual(schoolHeroColors("North Carolina", "Tar Heels"), { gradient: "#13294B", accent: "#7BAFD4" });
  assert.equal(getTeamPalette("Syracuse").secondary, "#FFFFFF");
});

test("manual hero overrides win without changing the palette used elsewhere", () => {
  for (const [school, mascot, storedPrimary, gradient, accent] of [
    ["Duke", "Blue Devils", "#003087", "#003087", "#00539B"],
    ["Stanford", "Cardinal", "#8C1515", "#2E2D29", "#8C1515"],
    ["Temple", "Owls", "#9D2235", "#9D2235", "#FFFFFF"],
    ["Tulsa", "Golden Hurricane", "#002D72", "#002D72", "#C5B783"],
    ["Houston", "Cougars", "#C8102E", "#C8102E", "#FFFFFF"],
    ["Utah", "Utes", "#CC0000", "#000000", "#CC0000"],
    ["Michigan State", "Spartans", "#18453B", "#18453B", "#FFFFFF"],
    ["Northwestern", "Wildcats", "#4E2A84", "#4E2A84", "#FFFFFF"],
    ["Ohio State", "Buckeyes", "#BB0000", "#BB0000", "#FFFFFF"],
    ["Penn State", "Nittany Lions", "#041E42", "#041E42", "#FFFFFF"],
    ["Wisconsin", "Badgers", "#C5050C", "#C5050C", "#FFFFFF"],
    ["Arkansas", "Razorbacks", "#9D2235", "#9D2235", "#FFFFFF"],
    ["Boise State", "Broncos", "#D64309", "#D64309", "#FFFFFF"],
    ["Buffalo", "Bulls", "#005BBB", "#005BBB", "#FFFFFF"],
    ["Fresno State", "Bulldogs", "#DB0032", "#DB0032", "#FFFFFF"],
    ["Kentucky", "Wildcats", "#0033A0", "#0033A0", "#FFFFFF"],
    ["Louisiana", "Ragin' Cajuns", "#CE181E", "#CE181E", "#FFFFFF"],
    ["Marshall", "Thundering Herd", "#00B140", "#00B140", "#FFFFFF"],
    ["Oklahoma", "Sooners", "#841617", "#841617", "#FFFFFF"],
    ["Ole Miss", "Rebels", "#CE1126", "#CE1126", "#006BA6"],
    ["Sam Houston", "Bearkats", "#FE5100", "#FE5100", "#FFFFFF"],
    ["South Carolina", "Gamecocks", "#73000A", "#73000A", "#FFFFFF"],
    ["Texas", "Longhorns", "#BF5700", "#BF5700", "#FFFFFF"],
    ["Texas A&M", "Aggies", "#500000", "#500000", "#FFFFFF"],
    ["Toledo", "Rockets", "#15397F", "#15397F", "#FFDA00"],
    ["UConn", "Huskies", "#000E2F", "#000E2F", "#FFFFFF"],
    ["UMass", "Minutemen", "#971B2F", "#971B2F", "#B1B3B3"],
    ["Western Kentucky", "Hilltoppers", "#C60C30", "#1E1E1E", "#C60C30"],
  ]) {
    assert.deepEqual(schoolHeroColors(school, mascot), { gradient, accent }, school);
    assert.equal(getTeamPalette(school, mascot).primary, storedPrimary, school);
  }
  assert.equal(getTeamPalette("Ohio State", "Buckeyes").secondary, "#666666");
  assert.equal(getTeamPalette("Ole Miss", "Rebels").secondary, "#14213D");
  assert.equal(schoolHeroColors("Houston Christian", "Huskies").accent, "#FA4D09");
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
