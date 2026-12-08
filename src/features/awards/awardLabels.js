export function awardShortLabel(name) {
  const s = String(name ?? "").trim();
  if (!s) return "";
  return s.replace(/(award|trophy)$/i, "").trim() || s;
}

export function isHeismanAwardName(name) {
  return String(name ?? "").toLowerCase().includes("heisman");
}

export function awardSortRank(name) {
  return isHeismanAwardName(name) ? 0 : 1;
}
