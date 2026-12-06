export const SENIOR_BOWL_LOGO_URL = `${import.meta.env.BASE_URL}logos/senior_bowl.png`;

export function normalizeBowlName(name) {
  return String(name ?? "")
    .replace(/\s+/g, " ")
    .replace(/\s*-\s*/g, " - ")
    .trim()
    .toLowerCase();
}

export function isNationalChampionshipBowl(name) {
  const normalized = normalizeBowlName(name);
  return /^(?:(?:cfp|bcs|college football playoff)\s*(?:-\s*)?)?nat(?:ional)?\.? championship(?: game)?$/.test(normalized);
}

export function isSeniorBowl(name) {
  return /\bsenior bowl\b/.test(normalizeBowlName(name));
}

export function createPostseasonLogoResolver(map, normalizeName = normalizeBowlName) {
  return (name) => {
    if (!name) return "";
    if (isSeniorBowl(name)) return SENIOR_BOWL_LOGO_URL;

    const raw = String(name);
    const direct = map.get(normalizeName(raw));
    if (direct) return direct;

    const stripped = raw
      .replace(/^cfp\s*-\s*/i, "")
      .replace(/^college football playoff\s*-\s*/i, "");
    const strippedKey = normalizeName(stripped);
    if (strippedKey && map.has(strippedKey)) {
      return map.get(strippedKey) || "";
    }

    const rawKey = normalizeName(raw);
    for (const [key, url] of map.entries()) {
      if (rawKey.includes(key) || key.includes(rawKey)) {
        return url || "";
      }
    }

    return "";
  };
}

export function buildSeasonBowlNameMap(bowlRows) {
  const bowlByKey = new Map();
  for (const r of bowlRows) {
    if (r.seasonYear == null || r.sewn == null || r.sgnm == null) continue;
    const name = String(r.bnme ?? "").trim();
    if (!name) continue;
    bowlByKey.set(`${r.seasonYear}|${r.sewn}|${r.sgnm}`, name);
  }
  return bowlByKey;
}

export function getSeasonBowlName(bowlByKey, seasonYearValue, sewnValue, sgnmValue) {
  if (seasonYearValue == null || sewnValue == null || sgnmValue == null) return "";
  return bowlByKey.get(`${seasonYearValue}|${sewnValue}|${sgnmValue}`) || "";
}
