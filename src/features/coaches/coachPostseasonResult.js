import { getCfpRound } from "../../domain/games/postseasonMeta.js";

const PLAYOFF_ROUNDS = ["CFP - Round 1", "CFP - Quarterfinals", "CFP - Semifinals", "National Championship"];

export function deepestPostseasonResult(games) {
  let result = null;
  let highestRound = -1;
  for (const game of games) {
    if (game.outcome !== "W" && game.outcome !== "L") continue;
    const round = PLAYOFF_ROUNDS.indexOf(getCfpRound(game));
    if (!result || round > highestRound || (round === highestRound && game.week > result.week)) {
      result = game;
      highestRound = round;
    }
  }
  return result;
}
