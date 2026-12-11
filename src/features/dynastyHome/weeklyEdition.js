import { formatTeamRecord } from "../../domain/games/gameFinalRecords.js";
import { hasSeasonGameResult, isAssignedMatchup } from "../../domain/games/gameResults.js";

const includesTeam = (game, teamId) => String(game.homeTgid) === teamId || String(game.awayTgid) === teamId;
const margin = (game) => Math.abs(Number(game.homeScore) - Number(game.awayScore));

export function getEditionWeeks({ games, covers, throughWeek }) {
  if (!Number.isInteger(throughWeek)) return [];
  return [...new Set([
    throughWeek,
    ...Object.keys(covers ?? {}).map(Number),
    ...games.filter((game) => isAssignedMatchup(game) && !game.isExhibition).map((game) => game.week),
  ])].filter((week) => Number.isInteger(week) && week >= 0 && week <= throughWeek).sort((a, b) => b - a);
}

export function selectHomeEdition(weeks, archivedRecruiting, currentRecruitingWeek, requested) {
  const recruitingWeeks = [...new Set([
    ...Object.keys(archivedRecruiting?.commitmentWeeks ?? {}).map(Number),
    archivedRecruiting?.week, currentRecruitingWeek,
  ].filter((week) => Number.isInteger(week) && week > 0))].sort((a, b) => b - a);
  const requestedRecruiting = /^recruiting-(\d+)$/.exec(requested ?? "");
  const selectedRecruiting = Number(requestedRecruiting?.[1]);
  const selectedGame = requested != null && weeks.includes(Number(requested)) ? Number(requested) : null;
  const recruitingWeek = recruitingWeeks.includes(selectedRecruiting) ? selectedRecruiting :
    selectedGame == null && recruitingWeeks.includes(currentRecruitingWeek) ? currentRecruitingWeek : null;
  const week = selectedGame ?? weeks[0];
  return { week, recruitingWeek, recruitingWeeks, value: recruitingWeek == null ? String(week) : `recruiting-${recruitingWeek}` };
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
