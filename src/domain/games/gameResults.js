import { buildSeasonBowlNameMap, getSeasonBowlName, isNationalChampionshipBowl, isSeniorBowl } from "./postseasonMeta.js";
import { calcTeamIdFromPgid } from "../players/playerRosterIds.js";

export function isAssignedMatchup({ homeTgid, awayTgid }) {
  const home = String(homeTgid ?? "");
  const away = String(awayTgid ?? "");
  return Boolean(home && away && home !== "511" && away !== "511" && home !== away);
}

export function isScheduledMatchup(game) {
  return game.isExhibition || isAssignedMatchup(game);
}

export function hasCompletedMatchup(game) {
  return isAssignedMatchup(game) && game.homeScore != null && game.awayScore != null;
}

// NCAA Next reserves these TGIDs for the American and National Seniors squads.
export function isSeniorBowlTeam(tgid) {
  const id = String(tgid).trim();
  return id === "245" || id === "246";
}

export function isSeniorBowlPlayerId(pgid) {
  return isSeniorBowlTeam(calcTeamIdFromPgid(pgid));
}

export function withBowlMetadata(game, bowlByKey) {
  const bowlName = getSeasonBowlName(bowlByKey, game.seasonYear, game.week, game.sgnm);
  const seniorBowl = isSeniorBowl(bowlName) ||
    (isSeniorBowlTeam(game.homeTgid) && isSeniorBowlTeam(game.awayTgid));
  if (seniorBowl) return { ...game, bowlName: isSeniorBowl(bowlName) ? bowlName : "Senior Bowl", isExhibition: true };
  return bowlName ? { ...game, bowlName } : game;
}

export function identifyBowlGames(games, bowls) {
  const bowlByKey = buildSeasonBowlNameMap(bowls);
  return games.map((game) => withBowlMetadata(game, bowlByKey));
}

export function hasSeasonGameResult(game) {
  return !game.isExhibition && hasCompletedMatchup(game);
}

export function hasCompletedNationalChampionship(game) {
  const homeScore = Number(game.homeScore);
  const awayScore = Number(game.awayScore);
  return isNationalChampionshipBowl(game.bowlName) &&
    hasSeasonGameResult(game) &&
    Number.isFinite(homeScore) && Number.isFinite(awayScore) && homeScore !== awayScore;
}

export function countCompletedGamesByTeam(games) {
  const counts = new Map();
  for (const game of games) {
    if (!hasSeasonGameResult(game)) continue;
    const home = String(game.homeTgid);
    const away = String(game.awayTgid);
    counts.set(home, (counts.get(home) ?? 0) + 1);
    counts.set(away, (counts.get(away) ?? 0) + 1);
  }
  return counts;
}
