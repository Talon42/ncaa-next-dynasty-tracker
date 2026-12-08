import { ONE_DECIMAL_KEYS, derivedValue, getGpForTab } from "../../domain/players/playerStatsUtils";

export function valueForStat(row, key, group) {
  const gp = getGpForTab(row, group);
  if (ONE_DECIMAL_KEYS.has(key)) return derivedValue(row, key, gp);
  return row[key];
}
