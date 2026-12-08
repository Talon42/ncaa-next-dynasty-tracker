export function displayStat(value) {
  return value === null || value === undefined || value === "" ? "—" : String(value);
}
