import { PLAYER_IDS_PER_TEAM } from "../players/playerRosterIds.js";

export const gameBoxSlot = ({ week, sgnm, awayTgid, homeTgid }) => `${week}:${sgnm}:${awayTgid}:${homeTgid}`;
const sourceSlot = ({ SEWN, SGNM }) => `${SEWN}:${SGNM}`;
const whole = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

export function validatedPeriods(rows, final) {
  if (!rows || rows.length < 4) return [];
  const sorted = [...rows].sort((a, b) => a.GQTR - b.GQTR);
  if (sorted.some((row, index) => row.GQTR !== index + 1 || row.GASC < 0 || row.GHSC < 0)) return [];
  if (sorted.reduce((n, row) => n + row.GASC, 0) !== final.GASC ||
      sorted.reduce((n, row) => n + row.GHSC, 0) !== final.GHSC) return [];
  return sorted.map((row) => ({ period: row.GQTR, away: row.GASC, home: row.GHSC }));
}

// Only interpret PLAC layouts cross-checked against one-game saves.
// These rows are highlights, not a complete player stat sheet.
function standout(row, player) {
  const name = [player?.FirstName, player?.LastName].filter(Boolean).join(" ");
  if (row.GQTR !== 7 || !name) return null;
  const identity = { sourcePlayerId: row.PGID, name, teamId: String(Math.floor(row.PGID / PLAYER_IDS_PER_TEAM)) };
  if ([2, 3].includes(row.PAty) && whole(row.PAsC, 0, row.PAsV) && whole(row.PAsV, 1, 150) && whole(row.PAsS, 0, 1500)) {
    return { ...identity, kind: "Passing", completions: row.PAsC, attempts: row.PAsV, yards: row.PAsS,
      ...(whole(row.PAcV, 0, 30) ? { totalTouchdowns: row.PAcV } : {}) };
  }
  if (row.PAty === 5 && whole(row.PAsC, 1, 150) && whole(row.PAsV, -100, 1000)) {
    return { ...identity, kind: "Rushing", attempts: row.PAsC, yards: row.PAsV };
  }
  if (row.PAty === 7 && whole(row.PAsS, 1, 100) && whole(row.PAcS, -100, 1000)) {
    return { ...identity, kind: "Receiving", receptions: row.PAsS, yards: row.PAcS };
  }
  if ([8, 9].includes(row.PAty) && whole(row.PAsC, 0, 60) && whole(row.PAsS, 0, 30) &&
      whole(row.PAcS, 0, 15) && whole(row.PAsV, 0, 60)) {
    const defense = {
      tackles: row.PAsC, sacks: row.PAsS, interceptions: row.PAcS, tacklesForLoss: row.PAsV,
      ...(row.PAty === 9 && whole(row.PAcC, 0, 20) ? { forcedFumbles: row.PAcC } : {}),
    };
    if (Object.values(defense).some((value) => value > 0)) return { ...identity, kind: "Defense", ...defense };
  }
  if (row.PAty === 10 && whole(row.PAsV, 1, 30) && whole(row.PAsC, 1, row.PAsV) && whole(row.PAsS, 1, 99)) {
    return { ...identity, kind: "Kicking", fieldGoalsMade: row.PAsC,
      fieldGoalAttempts: row.PAsV, longestFieldGoal: row.PAsS };
  }
  return null;
}

export function buildGameBoxScores({ schedule, quarters, accomplishments, players }) {
  const byGroup = (rows) => {
    const groups = new Map();
    for (const row of rows ?? []) {
      const key = sourceSlot(row);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(row);
    }
    return groups;
  };
  const scheduleBySlot = byGroup(schedule);
  const quarterGroups = byGroup(quarters);
  const highlightGroups = byGroup(accomplishments);
  const names = new Map(players.filter((row) => row.PTYP !== 3).map((row) => [row.PGID, row]));
  const result = {};
  for (const [slot, rows] of scheduleBySlot) {
    if (rows.length !== 1) continue;
    const [row] = rows;
    if (![1, 2].includes(row.GSTA) || !whole(row.GATG, 0, 510) ||
        !whole(row.GHTG, 0, 510) || row.GATG === row.GHTG) continue;
    const game = { week: row.SEWN, sgnm: row.SGNM, awayTgid: String(row.GATG), homeTgid: String(row.GHTG),
      awayScore: row.GASC, homeScore: row.GHSC };
    const periods = validatedPeriods(quarterGroups.get(slot), row);
    const seen = new Set();
    const standouts = (highlightGroups.get(slot) ?? []).flatMap((item) => {
      const line = standout(item, names.get(item.PGID));
      if (!line || ![game.awayTgid, game.homeTgid].includes(line.teamId)) return [];
      const teamScore = line.teamId === game.homeTgid ? game.homeScore : game.awayScore;
      if (line.kind === "Kicking" && (!Number.isInteger(teamScore) || line.fieldGoalsMade * 3 > teamScore)) return [];
      const key = `${line.sourcePlayerId}:${line.kind}`;
      if (seen.has(key)) return [];
      seen.add(key);
      return [line];
    });
    if (periods.length || standouts.length) result[gameBoxSlot(game)] = { ...game, boxScore: { periods, standouts } };
  }
  return result;
}

export function sameGameFinal(a, b) {
  return a && b && a.awayScore != null && a.homeScore != null &&
    a.awayScore === b.awayScore && a.homeScore === b.homeScore &&
    gameBoxSlot(a) === gameBoxSlot(b);
}

export function mergeGameBoxScore(game, earlier, incoming, { preserve = false } = {}) {
  const saved = sameGameFinal(game, earlier) ? earlier.boxScore : undefined;
  const next = sameGameFinal(game, incoming) ? incoming.boxScore : undefined;
  const [preferred, fallback] = preserve ? [saved, next] : [next, saved];
  const periods = preferred?.periods?.length ? preferred.periods : fallback?.periods ?? preferred?.periods;
  let standouts = preferred?.standouts?.length ? preferred.standouts : fallback?.standouts ?? preferred?.standouts;
  // An older archive can already have offensive highlights. Backfill the new
  // types without discarding those rows or overwriting an equivalent saved line.
  if (standouts === preferred?.standouts && standouts?.length && fallback?.standouts?.length) {
    const keys = new Set(standouts.map((line) => `${line.sourcePlayerId}:${line.kind}`));
    const additions = fallback.standouts.filter((line) => {
      const key = `${line.sourcePlayerId}:${line.kind}`;
      if (!["Defense", "Kicking"].includes(line.kind) || keys.has(key)) return false;
      keys.add(key);
      return true;
    });
    if (additions.length) standouts = [...standouts, ...additions];
  }
  if (!periods?.length && !standouts?.length) return undefined;
  if (periods === saved?.periods && standouts === saved?.standouts) return saved;
  return { periods: periods ?? [], standouts: standouts ?? [] };
}
