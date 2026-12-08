import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { root, withApplication } from "../../tests/harness/node-runtime.mjs";
import { decodeFixture, importFixture, readFixtures } from "../../tests/harness/fixtures.mjs";
import { getConferenceName } from "../../src/domain/games/conferences.js";

const dir = dirname(fileURLToPath(import.meta.url));
const fixture = (await readFixtures([{ name: "03_week6", roles: ["archiveSetup", "browserSeason"], bytes: 3473408,
  sha256: "0e6cfe46211c1e7da017c8579c6a04f71d5a81013b671e7d352883e2363c6dd3" }]))[0];
const logoRows = (await readFile(join(root, "public/logos/ncaa_team_logos.csv"), "utf8"))
  .split(/\r?\n/).slice(1).map((line) => {
    const [name, url] = line.split(/,(.+)/).filter(Boolean);
    return [name?.trim(), url?.trim()];
  }).filter(([name, url]) => name && url);
const logoByName = new Map(logoRows);
const abbreviations = new Map((await readFile(join(root, "public/abbreviations.csv"), "utf8")).split(/\r?\n/).slice(1)
  .map((line) => line.split(",")).filter((parts) => parts.length >= 2).map(([name, abbr]) => [name.trim(), abbr.trim()]));
const helpers = await build({
  entryPoints: [join(root, "src/features/players/playerStatValues.js")],
  bundle: true, format: "esm", platform: "node", write: false,
});
const { valueForStat } = await import(`data:text/javascript;base64,${Buffer.from(helpers.outputFiles[0].text).toString("base64")}`);
const { getGpForTab, getPlayerStatsPageDefs, positionLabel, classLabel, formatStat } = await import(`data:text/javascript;base64,${Buffer.from((await build({
  entryPoints: [join(root, "src/domain/players/playerStatsUtils.js")], bundle: true, format: "esm", platform: "node", write: false,
})).outputFiles[0].text).toString("base64")}`);
const columns = getPlayerStatsPageDefs("Passing");

await withApplication(async (app) => {
  const dynastyId = await app.createDynasty({ name: "UI evaluation fixture", startYear: 2026 });
  const decoded = decodeFixture(app, fixture);
  await importFixture(app, dynastyId, decoded);
  const year = 2026;
  const [stats, teams, identities] = await Promise.all([
    app.db.playerSeasonStats.where("[dynastyId+seasonYear]").equals([dynastyId, year]).toArray(),
    app.db.teamSeasons.where("[dynastyId+seasonYear]").equals([dynastyId, year]).toArray(),
    app.db.playerIdentities.where({ dynastyId }).toArray(),
  ]);
  const names = new Map(identities.map(({ playerUid, firstName, lastName }) => [playerUid, `${firstName} ${lastName}`.trim()]));
  const teamById = new Map(teams.map((team) => [String(team.tgid), team]));
  const rows = stats.filter((row) => row.tgid && Number(row.gpOff) > 0 && columns.some(({ key }) => {
    const value = valueForStat(row, key, "Passing");
    return Number.isFinite(value) && value !== 0;
  })).map((row) => {
    const team = teamById.get(String(row.tgid));
    const teamName = `${team?.tdna || ""} ${team?.tmna || ""}`.trim() || `Team ${row.tgid}`;
    const logoUrl = logoByName.get(String(team?.tdna ?? "").trim()) || "";
    const logoPath = logoUrl ? `/assets/team-logos/${row.tgid}.png` : "";
    const logoName = team?.tmna || teamName;
    const result = {
      uid: row.playerUid || `${year}-${row.pgid}`, pgid: row.pgid, playerName: names.get(row.playerUid) || `${row.firstName || ""} ${row.lastName || ""}`.trim() || `Player ${row.pgid}`,
      tgid: String(row.tgid), jersey: row.jersey ?? null, position: positionLabel(row.position), classYear: classLabel(row.classYear),
      teamName, teamAbbr: abbreviations.get(String(team?.tdna ?? "").trim()) || String(teamName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()), conferenceId: String(team?.cgid ?? ""), conference: getConferenceName(team?.cgid),
      logo: logoPath, logoUrl, logoName, gp: getGpForTab(row, "Passing"),
    };
    for (const { key } of columns) result[key] = valueForStat(row, key, "Passing");
    result.values = Object.fromEntries(columns.map(({ key }) => [key, formatStat(result[key], key)]));
    return result;
  });
  rows.sort((a, b) => Number(b.passYds || 0) - Number(a.passYds || 0));
  const payload = {
    meta: { fixture: fixture.name, sha256: fixture.sha256, season: year, rowCount: rows.length,
      source: "tests/fixtures/saves/03_week6 via production decoder, CSV importer, player stats query and formatter",
      snapshotGeneratedBy: "node ui-evaluation/scripts/generate-snapshot.mjs", columns },
    seasons: [year], teams: [...new Set(rows.map((row) => row.teamName))].sort(),
    conferences: [...new Set(rows.map((row) => row.conference))].sort(), rows,
  };
  const out = join(dir, "..", "data", `${year}.json`);
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, `${JSON.stringify(payload, null, 2)}\n`);
  console.log(`Wrote ${rows.length} rows for ${year} to ${out}`);
});
