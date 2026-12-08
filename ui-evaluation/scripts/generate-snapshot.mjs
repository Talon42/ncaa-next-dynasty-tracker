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
async function loadBundledModule(entryPoint) {
  const result = await build({ entryPoints: [join(root, entryPoint)], bundle: true, format: "esm", platform: "node", define: { "import.meta.env.BASE_URL": "\"/\"" }, write: false });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString("base64")}`);
}
const [{ valueForStat }, playerStats, gameResults] = await Promise.all([
  loadBundledModule("src/features/players/playerStatValues.js"),
  loadBundledModule("src/domain/players/playerStatsUtils.js"),
  loadBundledModule("src/domain/games/gameResults.js"),
]);
const { getPlayerStatsPageDefs, formatStat, getGpForTab, positionLabel, classLabel, rowHasStatsForTab } = playerStats;
const { countCompletedGamesByTeam, isSeniorBowlTeam } = gameResults;
const columns = getPlayerStatsPageDefs("Passing");

await withApplication(async (app) => {
  const dynastyId = await app.createDynasty({ name: "UI evaluation fixture", startYear: 2026 });
  const decoded = decodeFixture(app, fixture);
  await importFixture(app, dynastyId, decoded);
  const year = 2026;
  const [stats, teams, identities, games] = await Promise.all([
    app.db.playerSeasonStats.where("[dynastyId+seasonYear]").equals([dynastyId, year]).toArray(),
    app.db.teamSeasons.where("[dynastyId+seasonYear]").equals([dynastyId, year]).toArray(),
    app.db.playerIdentities.where({ dynastyId }).toArray(),
    app.db.games.where("[dynastyId+seasonYear]").equals([dynastyId, year]).toArray(),
  ]);
  const identityByUid = new Map(identities.map((identity) => [identity.playerUid, identity]));
  const teamById = new Map(teams.map((team) => [String(team.tgid), team]));
  const teamGamesByTgid = countCompletedGamesByTeam(games);
  const rows = stats.filter((row) => row.tgid && !isSeniorBowlTeam(row.tgid) && rowHasStatsForTab(row, columns, "Passing")).map((row) => {
    const team = teamById.get(String(row.tgid));
    const teamName = `${team?.tdna || ""} ${team?.tmna || ""}`.trim() || `Team ${row.tgid}`;
    const logoUrl = logoByName.get(String(team?.tdna ?? "").trim()) || "";
    const logoPath = logoUrl ? `/assets/team-logos/${row.tgid}.png` : "";
    const logoName = team?.tmna || teamName;
    const identity = identityByUid.get(row.playerUid);
    const playerName = `${identity?.firstName ?? row.firstName ?? ""} ${identity?.lastName ?? row.lastName ?? ""}`.trim() || `Player ${row.pgid}`;
    const result = {
      uid: row.playerUid || `${year}-${row.pgid}`, pgid: row.pgid, playerName,
      playerSortName: `${identity?.lastName ?? row.lastName ?? ""} ${identity?.firstName ?? row.firstName ?? ""}`.trim() || playerName,
      tgid: String(row.tgid), jersey: row.jersey ?? null, position: positionLabel(row.position), positionCode: row.position, classYear: classLabel(row.classYear), classYearCode: row.classYear,
      teamName, teamAbbr: abbreviations.get(String(team?.tdna ?? "").trim()) || String(teamName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()), conferenceId: String(team?.cgid ?? ""), conference: getConferenceName(team?.cgid),
      logo: logoPath, logoUrl: logoPath, logoSourceUrl: logoUrl, logoName, gp: getGpForTab(row, "Passing"),
      teamGames: teamGamesByTgid.get(String(row.tgid)) ?? 0,
    };
    for (const { key } of columns) result[key] = valueForStat(row, key, "Passing");
    result.values = Object.fromEntries(columns.map(({ key }) => [key, formatStat(result[key], key)]));
    return result;
  });
  rows.sort((a, b) => a.playerSortName.localeCompare(b.playerSortName));
  const payload = {
    meta: { fixture: fixture.name, sha256: fixture.sha256, season: year, rowCount: rows.length,
      source: "tests/fixtures/saves/03_week6 via production decoder, CSV importer, Player Stats row eligibility, identity, game qualifier and formatter helpers",
      snapshotGeneratedBy: "node ui-evaluation/scripts/generate-snapshot.mjs", columns },
    seasons: [year], teams: [...new Set(rows.map((row) => row.teamName))].sort(),
    conferences: [...new Set(rows.map((row) => row.conference))].sort(), rows,
  };
  const out = join(dir, "..", "data", `${year}.json`);
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, `${JSON.stringify(payload, null, 2)}\n`);
  console.log(`Wrote ${rows.length} rows for ${year} to ${out}`);
});
