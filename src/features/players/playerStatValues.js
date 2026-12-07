import { ONE_DECIMAL_KEYS, derivedValue, getGpForTab } from "../../domain/players/playerStatsUtils";

export function normalizeTab(tab) {
  return tab === "Kicking" || tab === "Returns" || tab === "Punting" ? "Special Teams" : tab;
}

const DERIVED_STAT_KEYS = new Set(["retTd", "totalTd", "scoringPts"]);

export function valueForStat(row, key, tab) {
  const effectiveTab = normalizeTab(tab);
  if (key === "gp") return getGpForTab(row, effectiveTab);
  if (ONE_DECIMAL_KEYS.has(key) || DERIVED_STAT_KEYS.has(key)) {
    return derivedValue(row, key, getGpForTab(row, effectiveTab));
  }
  return row[key];
}
