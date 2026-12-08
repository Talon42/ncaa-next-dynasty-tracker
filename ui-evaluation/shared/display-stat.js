// Production formatStat returns an empty string for unavailable values; retain that display contract in each preview.
export function displayStat(value) {
  return value === null || value === undefined ? "" : String(value);
}
