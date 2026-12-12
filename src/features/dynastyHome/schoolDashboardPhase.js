import { hasSeasonGameResult, isAssignedMatchup } from "../../domain/games/gameResults.js";
import { getCfpRound, isSeniorBowl } from "../../domain/games/postseasonMeta.js";
import { positionLabel } from "../../domain/players/playerStatsUtils.js";

const postseasonMatchup = (game) => !game.isExhibition && Boolean(game.bowlName?.trim()) && isAssignedMatchup(game);

export function schoolDashboardPhase({ savePhase, saveLabel, recruitingWeek, week, games }) {
  if (recruitingWeek != null || savePhase === "recruiting") return "recruiting";
  if (savePhase === "offseason") return "offseason";
  const hasRegularGamesAhead = games.some((game) =>
    !game.isExhibition && !game.bowlName && isAssignedMatchup(game) && game.week > week);
  if (savePhase !== "preseason" && (/^Postseason\b/i.test(saveLabel ?? "") ||
    (!hasRegularGamesAhead && games.some((game) => postseasonMatchup(game) && game.week <= week)))) return "postseason";
  return "season";
}

export function schoolPostseasonGames(games, teamId, editionWeek) {
  const path = games.filter((game) => postseasonMatchup(game) &&
    [game.homeTgid, game.awayTgid].some((id) => String(id) === String(teamId)))
    .sort((first, second) => first.week - second.week || Number(first.sgnm) - Number(second.sgnm));
  const last = path.filter((game) => game.week <= editionWeek && hasSeasonGameResult(game)).at(-1);
  const [next, ...remaining] = path.filter((game) => game.week > editionWeek ||
    (game.week === editionWeek && !hasSeasonGameResult(game)));
  return { last, next, remaining };
}

// The card is derived from the active season's results. A later loss doesn't
// erase a school win, and a different season can't inherit the previous trophy.
export function latestSchoolPostseasonWin(games, teamId, editionWeek, isPreseason) {
  if (isPreseason) return null;
  let latest = null;
  for (const game of games) {
    if (!postseasonMatchup(game) || isSeniorBowl(game.bowlName) || game.week > editionWeek || !hasSeasonGameResult(game)) continue;
    if (!getCfpRound(game) && !/\bbowl\b/i.test(game.bowlName)) continue;
    const home = String(game.homeTgid) === teamId;
    const away = String(game.awayTgid) === teamId;
    if ((!home && !away) || !(Number(game[home ? "homeScore" : "awayScore"]) > Number(game[home ? "awayScore" : "homeScore"]))) continue;
    if (!latest || game.week > latest.week || (game.week === latest.week && Number(game.sgnm) > Number(latest.sgnm))) latest = game;
  }
  return latest;
}

export function schoolScheduleGames(games, teamId, editionWeek, isPreseason) {
  return games.filter((game) => !game.isExhibition && Number.isInteger(game.week) && isAssignedMatchup(game) &&
    [game.homeTgid, game.awayTgid].some((id) => String(id) === String(teamId)))
    .sort((first, second) => first.week - second.week || Number(first.sgnm) - Number(second.sgnm))
    .map((game) => ({ game, finished: !isPreseason && game.week <= editionWeek && hasSeasonGameResult(game) }));
}

export function schoolRecruitingReplacesUpcoming({ phase, nextGame, isPreseason }) {
  return !nextGame && !isPreseason && ["postseason", "offseason", "recruiting"].includes(phase);
}

export function schoolScheduleWithByes(schedule, games) {
  const lastRegularWeek = schedule.filter(({ game }) => !game.bowlName).at(-1)?.game.week;
  if (lastRegularWeek == null) return schedule;
  const schoolWeeks = new Set(schedule.map(({ game }) => game.week));
  // Only mark a bye on a confirmed regular-season league week, never create
  // idle weeks between the end of the regular schedule and a bowl or playoff.
  const byes = new Set();
  for (const game of games) {
    if (Number.isInteger(game.week) && game.week > 0 && game.week < lastRegularWeek && !schoolWeeks.has(game.week) &&
        !game.bowlName && !game.isExhibition && isAssignedMatchup(game)) byes.add(game.week);
  }
  const weekOf = (entry) => entry.game?.week ?? entry.byeWeek;
  return [...schedule, ...[...byes].map((byeWeek) => ({ byeWeek }))].sort((a, b) => weekOf(a) - weekOf(b));
}

export function schoolCommitmentHighlights(archive, week, teamId) {
  return Object.entries(archive?.commitmentWeeks ?? {})
    .filter(([item]) => week == null || Number(item) <= week)
    .sort(([first], [second]) => Number(second) - Number(first))
    .flatMap(([item, recruits]) => recruits.filter((recruit) => String(recruit.teamId) === String(teamId))
      .map((recruit) => ({ ...recruit, week: Number(item) })))
    .slice(0, 3);
}

export function seniorHeavyPositions(players, teamId) {
  const positions = new Map();
  for (const player of players) {
    if (String(player.tgid) !== String(teamId) || player.position == null || player.classYear == null ||
      ![0, 1, 2, 3].includes(Number(player.classYear))) continue;
    const position = positionLabel(player.position);
    if (!position || /^\d+$/.test(position)) continue;
    const counts = positions.get(position) ?? { position, senior: 0, total: 0 };
    counts.total++;
    if (Number(player.classYear) === 3 || Number(player.redshirt) === 2) counts.senior++;
    positions.set(position, counts);
  }
  return [...positions.values()].filter(({ senior, total }) => total >= 2 && senior * 2 >= total)
    .sort((first, second) => second.senior / second.total - first.senior / first.total || second.senior - first.senior ||
      first.position.localeCompare(second.position)).slice(0, 3);
}
