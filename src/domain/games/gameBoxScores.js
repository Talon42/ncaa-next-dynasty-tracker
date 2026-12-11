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

// Only interpret the offensive PLAC layouts cross-checked against a save
// with exactly one completed game per team. Other event types are not a stat sheet.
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
  const periods = preferred?.periods?.length ? preferred.periods : fallback?.periods;
  const standouts = preferred?.standouts?.length ? preferred.standouts : fallback?.standouts;
  if (!periods?.length && !standouts?.length) return undefined;
  if (periods === saved?.periods && standouts === saved?.standouts) return saved;
  return { periods: periods ?? [], standouts: standouts ?? [] };
}
