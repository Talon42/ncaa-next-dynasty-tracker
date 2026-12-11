import { CONFERENCES_BY_CGID } from "../../domain/games/conferences.js";
import { hasSeasonGameResult, isAssignedMatchup } from "../../domain/games/gameResults.js";

const includesTeam = (game, teamId) => String(game.homeTgid) === teamId || String(game.awayTgid) === teamId;
const margin = (game) => Math.abs(Number(game.homeScore) - Number(game.awayScore));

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
  return Object.fromEntries([away, home].map((id) => {
    const outcomes = throughFinal.filter((row) => includesTeam(row, id));
    const overall = formatTeamRecord(outcomes, id);
    const conferenceId = conferences?.get(id);
    const conference = CONFERENCES_BY_CGID[conferenceId];
    if (!conference || conference === "Independent") return [id, overall];
    const conferenceGames = outcomes.filter((row) => !row.bowlName &&
      conferences.get(String(row.awayTgid)) === conferenceId &&
      conferences.get(String(row.homeTgid)) === conferenceId);
    return [id, `${overall}, ${formatTeamRecord(conferenceGames, id)} ${conference}`];
  }));
}

export function getEditionWeeks({ games, covers, throughWeek }) {
  if (!Number.isInteger(throughWeek)) return [];
  return [...new Set([
    throughWeek,
    ...Object.keys(covers ?? {}).map(Number),
    ...games.filter((game) => isAssignedMatchup(game) && !game.isExhibition).map((game) => game.week),
  ])].filter((week) => Number.isInteger(week) && week >= 0 && week <= throughWeek).sort((a, b) => b - a);
}

export function buildWeeklyEdition({ games, week, covers, userTeamIds, isHistorical, isPreseason, pollRanks }) {
  const seasonGames = games.filter((game) => isAssignedMatchup(game) && !game.isExhibition &&
    Number.isInteger(game.week)).sort((a, b) => a.week - b.week || Number(a.sgnm) - Number(b.sgnm));
  const thisWeek = isPreseason ? [] : seasonGames.filter((game) => game.week === week);
  const completedThisWeek = thisWeek.filter(hasSeasonGameResult);
  const completedEarlier = isPreseason ? [] : seasonGames.filter((game) => game.week < week && hasSeasonGameResult(game));
  const teamIds = [...new Set(userTeamIds.map(String))];
  const teams = teamIds.map((teamId) => {
    const prior = completedEarlier.filter((game) => includesTeam(game, teamId));
    const current = thisWeek.filter((game) => includesTeam(game, teamId));
    const results = [...prior, ...current.filter(hasSeasonGameResult)];
    const later = seasonGames.filter((game) => (isPreseason ? game.week >= week : game.week > week) &&
      includesTeam(game, teamId));
    const upcoming = [...current.filter((game) => !hasSeasonGameResult(game)), ...later];
    return {
      teamId, current, last: results.at(-1) ?? null, upcoming,
      record: formatTeamRecord(results, teamId),
    };
  });
  const previousWeek = completedEarlier.at(-1)?.week;
  const finals = completedThisWeek.length || isHistorical
    ? completedThisWeek : completedEarlier.filter((game) => game.week === previousWeek);
  const rank = (team) => pollRanks?.get(String(team)) ?? Infinity;
  const topRank = (game) => Math.min(rank(game.homeTgid), rank(game.awayTgid));
  const isRankedGame = (game) => topRank(game) <= 25;
  const rankOrder = (a, b) => topRank(a) - topRank(b);
  const leagueFinals = finals.filter(isRankedGame).sort((a, b) => rankOrder(a, b) || margin(a) - margin(b));
  const leagueMatchups = thisWeek.filter((game) => !hasSeasonGameResult(game) && isRankedGame(game)).sort(rankOrder);
  return {
    cover: covers?.[week] ?? null, teams, leagueFinals,
    finalsWeek: completedThisWeek.length || isHistorical ? week : previousWeek,
    leagueMatchups,
  };
}
