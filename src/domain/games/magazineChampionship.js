import { hasSeasonGameResult } from "./gameResults.js";
import { isNationalChampionshipBowl } from "./postseasonMeta.js";

const championCopy = /\b(?:are|is|were|was|crowned)\s+(?:(?:your|the|new)\s+)*(?:20\d{2}\s+)?national\s+champ(?:ion)?s?\b/i;

export const declaresNationalChampion = (summary) => championCopy.test(summary ?? "");

// The cover can lag the title game by two editions. Require a known
// championship slot and confirm that the cover's team actually won it.
export function findMagazineChampionshipFinal({ teamId, week, summary }, games) {
  if (!declaresNationalChampion(summary)) return null;
  const id = String(teamId);
  const matches = games.filter((game) => game.week >= week - 2 && game.week <= week &&
    isNationalChampionshipBowl(game.bowlName) && hasSeasonGameResult(game) &&
    ((String(game.homeTgid) === id && Number(game.homeScore) > Number(game.awayScore)) ||
      (String(game.awayTgid) === id && Number(game.awayScore) > Number(game.homeScore))));
  return matches.length === 1 ? matches[0] : null;
}
