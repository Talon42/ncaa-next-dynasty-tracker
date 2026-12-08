import { ONE_DECIMAL_KEYS, STAT_DEFS } from "../../domain/players/playerStatsUtils.js";

const LONG_KEYS = new Set(["fgLong", "puntLong", "krLong", "prLong"]);
const sumOrZero = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;

function maxOrNull(a, b) {
  if (!Number.isFinite(a) && !Number.isFinite(b)) return null;
  if (!Number.isFinite(a)) return b;
  if (!Number.isFinite(b)) return a;
  return Math.max(a, b);
}

export function computePlayerCareerTotals(rows = []) {
  const totals = {
    gpOff: 0, gpDef: 0, gpSpec: 0, gpOl: 0,
    fgLong: null, puntLong: null, krLong: null, prLong: null,
  };
  for (const row of rows) {
    totals.gpOff += sumOrZero(row.gpOff);
    totals.gpDef += sumOrZero(row.gpDef);
    totals.gpSpec += sumOrZero(row.gpSpec);
    totals.gpOl += sumOrZero(row.gpOl);
    const seen = new Set();
    for (const { key } of STAT_DEFS) {
      if (seen.has(key)) continue;
      seen.add(key);
      if (ONE_DECIMAL_KEYS.has(key)) continue;
      if (LONG_KEYS.has(key)) totals[key] = maxOrNull(totals[key], Number(row[key]));
      else totals[key] = sumOrZero(totals[key]) + sumOrZero(row[key]);
    }
  }
  return totals;
}
