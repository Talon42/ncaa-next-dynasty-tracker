import { getConferenceName, isFbsConferenceName } from "../../domain/games/conferences.js";
import { hasSeasonGameResult } from "../../domain/games/gameResults.js";
import { deriveTeamPerGameStats } from "../teams/teamStatCalculations.js";

const metrics = [
  { key: "offPtsPerGame", label: "Points scored" },
  { key: "totOffYpg", label: "Total yards", fields: ["tsoy"] },
  { key: "passYpg", label: "Passing yards", fields: ["tsop"] },
  { key: "rushYpg", label: "Rushing yards", fields: ["tsor"] },
  { key: "defPtsPerGame", label: "Points allowed", lower: true },
  { key: "defTotYpg", label: "Yards allowed", fields: ["tsdp", "tsdy"], lower: true },
];

const defenseSplits = [
  { key: "defPassYpg", label: "Passing yards allowed", fields: ["tsdp"], lower: true },
  { key: "defRushYpg", label: "Rushing yards allowed", fields: ["tsdy"], lower: true },
];

export function teamDashboardStats({ teams, stats, games, teamIds, includeDefenseSplits = false }) {
  const categories = includeDefenseSplits ? [...metrics, ...defenseSplits] : metrics;
  const scores = new Map();
  const count = (id, pointsFor, pointsAgainst) => {
    const line = scores.get(String(id)) ?? { games: 0, pointsFor: 0, pointsAgainst: 0 };
    line.games++;
    line.pointsFor += Number(pointsFor);
    line.pointsAgainst += Number(pointsAgainst);
    scores.set(String(id), line);
  };
  for (const game of games) {
    if (!hasSeasonGameResult(game) || !Number.isFinite(Number(game.homeScore)) || !Number.isFinite(Number(game.awayScore))) continue;
    count(game.homeTgid, game.homeScore, game.awayScore);
    count(game.awayTgid, game.awayScore, game.homeScore);
  }

  const archived = new Map(stats.map((row) => [String(row.tgid), row]));
  const rows = teams.flatMap((team) => {
    const id = String(team.tgid);
    const score = scores.get(id);
    const fbs = isFbsConferenceName(getConferenceName(team.cgid));
    if (!score || (!fbs && !teamIds.has(id))) return [];
    const raw = Object.fromEntries(Object.entries(archived.get(id) ?? {}).map(([key, value]) => [key.toLowerCase(), value]));
    const values = deriveTeamPerGameStats(raw, score);
    return [{ id, fbs, values: Object.fromEntries(categories.flatMap(({ key, fields }) =>
      fields?.some((field) => raw[field] == null || raw[field] === "" || !Number.isFinite(Number(raw[field])))
        ? [] : [[key, values[key]]])) }];
  });
  const league = rows.filter(({ fbs }) => fbs);
  return new Map(rows.filter(({ id }) => teamIds.has(id)).map(({ id, fbs, values }) => [
    id,
    categories.flatMap(({ key, label, lower }) => {
      const value = values[key];
      if (!Number.isFinite(value)) return [];
      const rank = fbs ? 1 + league.filter((other) => Number.isFinite(other.values[key]) &&
        (lower ? other.values[key] < value : other.values[key] > value)).length : null;
      return [{ key, label, value, rank }];
    }),
  ]));
}
