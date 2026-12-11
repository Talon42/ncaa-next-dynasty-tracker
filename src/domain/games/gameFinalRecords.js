import { CONFERENCES_BY_CGID } from "./conferences.js";
import { hasSeasonGameResult } from "./gameResults.js";

const includesTeam = (game, teamId) => String(game.homeTgid) === teamId || String(game.awayTgid) === teamId;

export function formatTeamRecord(results, teamId) {
  let wins = 0, losses = 0, ties = 0;
  for (const game of results) {
    const home = String(game.homeTgid) === teamId;
    const ours = Number(home ? game.homeScore : game.awayScore);
    const theirs = Number(home ? game.awayScore : game.homeScore);
    if (ours > theirs) wins++;
    else if (ours < theirs) losses++;
    else ties++;
  }
  return `${wins}-${losses}${ties ? `-${ties}` : ""}`;
}

// Both compact cards and magazine box scores use the same season chronology.
export function gameFinalRecords(game, games, conferences) {
  const away = String(game.awayTgid);
  const home = String(game.homeTgid);
  const isGame = (row) => row.week === game.week && String(row.awayTgid) === away &&
    String(row.homeTgid) === home && (game.sgnm == null || row.sgnm === game.sgnm);
  const final = games.find((row) => isGame(row) && hasSeasonGameResult(row));
  if (!final) return {};
  const throughFinal = games.filter((row) => hasSeasonGameResult(row) &&
    (row.week < final.week || (row.week === final.week &&
      (row === final || (Number.isInteger(final.sgnm) && Number.isInteger(row.sgnm) && row.sgnm < final.sgnm)))));
  return matchupRecords([away, home], throughFinal, conferences);
}

export function gamePreviewRecords(game, games, conferences, editionWeek) {
  // A bye can point the preview at a later week. Don't borrow results from
  // games that hadn't happened yet in the selected edition.
  const priorResults = games.filter((row) => row.week < game.week && row.week <= editionWeek &&
    hasSeasonGameResult(row));
  return matchupRecords([String(game.awayTgid), String(game.homeTgid)], priorResults, conferences);
}

export function summarizeTeamRecord(results, teamId, conferences) {
  const id = String(teamId);
  const outcomes = results.filter((row) => includesTeam(row, id));
  const overall = formatTeamRecord(outcomes, id);
  const conferenceId = conferences?.get(id);
  const conference = CONFERENCES_BY_CGID[conferenceId] ?? null;
  const conferenceGames = conference && conference !== "Independent" ? outcomes.filter((row) =>
    !row.bowlName && conferences.get(String(row.awayTgid)) === conferenceId &&
    conferences.get(String(row.homeTgid)) === conferenceId) : null;
  return { overall, conference, conferenceRecord: conferenceGames ? formatTeamRecord(conferenceGames, id) : null };
}

function matchupRecords(teams, results, conferences) {
  return Object.fromEntries(teams.map((id) => {
    const { overall, conferenceRecord, conference } = summarizeTeamRecord(results, id, conferences);
    return [id, conferenceRecord ? `${overall}, ${conferenceRecord} ${conference}` : overall];
  }));
}
