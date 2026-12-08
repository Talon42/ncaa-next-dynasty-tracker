import { db } from "../database/db";
import { hasCompletedNationalChampionship, identifyBowlGames } from "../domain/games/gameResults";

export async function loadDynastyGames(dynastyId, seasonYear) {
  const scope = seasonYear == null ? { dynastyId } : { dynastyId, seasonYear };
  const [games, bowls] = await Promise.all([
    db.games.where(scope).toArray(),
    db.bowlGames.where(scope).toArray(),
  ]);
  return identifyBowlGames(games, bowls);
}

export async function getCompletedChampionshipSeasons(dynastyId, seasonYears) {
  const checkedYears = await Promise.all(
    [...new Set(seasonYears)].map(async (year) => {
      const games = await loadDynastyGames(dynastyId, year);
      return games.some(hasCompletedNationalChampionship) ? year : null;
    })
  );
  return new Set(checkedYears.filter((year) => year != null));
}
