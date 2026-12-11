import { db } from "../database/db";
import { addRecordSeason, careerRecordMarks, createRecordBaseline, currentRecordMarks } from "../domain/records/playerRecords";
import { addFbsGameAndTeamMarks, fbsTeamIds, nationalBenchmarksExceeded, nationalPlayerMarks } from "../domain/records/fbsRecordMarks";

let previousArchive;

export async function readRecordArchive(dynastyId, beforeYear = Infinity) {
  const keys = await db.teamSeasons.where("[dynastyId+seasonYear]")
    .between([dynastyId, 0], [dynastyId, beforeYear], true, false)
    .uniqueKeys();
  const archive = createRecordBaseline();
  const national = createRecordBaseline({ includeSchools: false });
  const gamesAndTeams = new Map();
  for (const key of keys) {
    const [players, teams, games, teamStats] = await Promise.all([
      db.playerSeasonStats.where("[dynastyId+seasonYear]").equals(key).toArray(),
      db.teamSeasons.where("[dynastyId+seasonYear]").equals(key).toArray(),
      db.games.where("[dynastyId+seasonYear]").equals(key).toArray(),
      db.teamStats.where("[dynastyId+seasonYear]").equals(key).toArray(),
    ]);
    const eligible = fbsTeamIds(teams);
    addRecordSeason(archive, players);
    addRecordSeason(national, players.filter((row) => eligible.has(String(row.tgid))));
    addFbsGameAndTeamMarks(gamesAndTeams, { games, teamStats, eligible, seasonYear: key[1] });
  }
  return { archive, national, gamesAndTeams };
}

export async function recordMarksForRefresh(dynasty, year, rows, { teams, games, teamStats }) {
  const { id, recordHistoryRevision } = dynasty;
  const key = JSON.stringify([id, recordHistoryRevision, year]);
  if (previousArchive?.key !== key) {
    const baseline = await readRecordArchive(id, year);
    baseline.archive.marks = careerRecordMarks(baseline.archive);
    baseline.national.marks = careerRecordMarks(baseline.national);
    previousArchive = { key, baseline };
  }
  const { archive, national, gamesAndTeams } = previousArchive.baseline;
  const eligible = fbsTeamIds(teams);
  const liveGamesAndTeams = addFbsGameAndTeamMarks(new Map(gamesAndTeams), { games, teamStats, eligible, seasonYear: year });
  const liveNational = nationalPlayerMarks(currentRecordMarks(national, rows.filter((row) => eligible.has(String(row.tgid)))));
  return new Map([
    ...currentRecordMarks(archive, rows),
    ...[...liveGamesAndTeams].filter(([, mark]) => mark.scope.endsWith("/schoolGame")),
    ...nationalBenchmarksExceeded(new Map([...liveNational, ...liveGamesAndTeams])),
  ]);
}
