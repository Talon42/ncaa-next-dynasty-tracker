import { declaresNationalChampion } from "../../domain/games/magazineChampionship.js";
import { hasSeasonGameResult } from "../../domain/games/gameResults.js";
import { containsMagazineLabel, findMagazineMatchup, magazineTeamGames, normalizeMagazineText } from "../../domain/games/magazineMatchups.js";
import { formatTeamRecord } from "./weeklyEdition.js";

export function magazineAwardNames(rows) {
  return [...new Set(["Heisman Memorial Trophy", ...rows.map(({ awardName }) => awardName).filter(Boolean)])];
}

export function getMagazineContext(cover, { games, teamAliases, awardNames }) {
  if (!cover) return {};
  const { teamId, week, featuredPlayer, game: saved } = cover;
  const text = normalizeMagazineText(`${cover.headline ?? ""} ${cover.summary ?? ""}`);
  const awardMatches = awardNames.filter((name) => {
    const label = normalizeMagazineText(name);
    const short = label.replace(/ (?:award|trophy)$/, "");
    return containsMagazineLabel(text, label) || containsMagazineLabel(text, short) ||
      (label === "heisman memorial trophy" && containsMagazineLabel(text, "heisman"));
  });
  const award = awardMatches.length === 1 ? awardMatches[0] : null;
  const teamGames = magazineTeamGames(games, teamId);
  if (saved && saved.week <= week) {
    const linked = teamGames.find((game) => game.week === saved.week &&
      String(game.awayTgid) === saved.awayTeamId && String(game.homeTgid) === saved.homeTeamId);
    return { award, game: { ...saved, final: true, label: saved.label ?? linked?.bowlName,
      kickoffMinutes: linked?.kickoffMinutes ?? saved.kickoffMinutes } };
  }
  const match = findMagazineMatchup(cover, teamGames, teamAliases, { award });
  if (match) {
    const { game, final, label } = match;
    return { award, game: {
      week: game.week, awayTeamId: String(game.awayTgid), homeTeamId: String(game.homeTgid),
      awayScore: final ? game.awayScore : null, homeScore: final ? game.homeScore : null,
      label: label ?? game.bowlName, kickoffMinutes: game.kickoffMinutes, final,
    } };
  }
  const knownResults = !award && !featuredPlayer && !declaresNationalChampion(cover.summary)
    ? teamGames.filter((game) => game.week <= week && hasSeasonGameResult(game)) : [];
  return { award, record: knownResults.length ? formatTeamRecord(knownResults, teamId) : null };
}

export function magazineGameRecords(game, games) {
  if (!game?.final) return {};
  const isCoverGame = (row) => row.week === game.week &&
    String(row.awayTgid) === game.awayTeamId && String(row.homeTgid) === game.homeTeamId;
  const slot = games.find(isCoverGame)?.sgnm;
  const throughFinal = games.filter((row) => hasSeasonGameResult(row) &&
    (row.week < game.week || (row.week === game.week &&
      (isCoverGame(row) || (Number.isInteger(slot) && Number.isInteger(row.sgnm) && row.sgnm < slot)))));
  const records = {};
  for (const id of [game.awayTeamId, game.homeTeamId]) {
    const outcomes = magazineTeamGames(throughFinal, id);
    if (outcomes.some(isCoverGame)) records[id] = formatTeamRecord(outcomes, id);
  }
  return records;
}
