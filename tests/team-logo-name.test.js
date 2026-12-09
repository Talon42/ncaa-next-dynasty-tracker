import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import Papa from "papaparse";
import { logoUrlForTeamName, normalizeTeamNameKey } from "../src/services/teamLogoName.js";

test("logo lookup resolves abbreviated and case-varied names from the bundled CSV", async () => {
  const csv = await readFile(new URL("../public/logos/ncaa_team_logos.csv", import.meta.url), "utf8");
  const rows = Papa.parse(csv, { header: true, skipEmptyLines: true }).data;
  const logosByNameKey = new Map(rows.map((row) => [normalizeTeamNameKey(row.name), row.url]));

  assert.equal(
    logoUrlForTeamName("E Washington", logosByNameKey),
    "https://a.espncdn.com/i/teamlogos/ncaa/500/331.png",
  );
  assert.equal(
    logoUrlForTeamName("McNeese State", logosByNameKey),
    "https://a.espncdn.com/i/teamlogos/ncaa/500/2377.png",
  );
});
