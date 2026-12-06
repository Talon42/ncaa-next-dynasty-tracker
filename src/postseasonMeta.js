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

export function getCfpRound({ bowlName, week } = {}) {
  const name = normalizeBowlName(bowlName);
  const scheduleWeek = Number(week);
  const isCfpLabel = /^(?:cfp|college football playoff)\b/.test(name);

  if (/nat(?:ional)?\.? championship/.test(name)) return "National Championship";
  if (/\bround\s*1\b/.test(name)) return "CFP - Round 1";
  if (/quarterfinal/.test(name)) return "CFP - Quarterfinals";
  if (/semifinal/.test(name)) return "CFP - Semifinals";

  // NCAA Next schedules the CFP quarterfinals in the traditional New Year's
  // bowls and the semifinals in the Peach and Fiesta Bowls.
  if ((scheduleWeek === 19 || scheduleWeek === 20) && /\b(orange|rose|cotton|sugar) bowl\b/.test(name)) {
    return "CFP - Quarterfinals";
  }
  if (scheduleWeek === 21 && /\b(peach|fiesta) bowl\b/.test(name)) return "CFP - Semifinals";

  if (!isCfpLabel) return null;
  if (scheduleWeek === 22) return "National Championship";
  if (scheduleWeek === 21) return "CFP - Semifinals";
  if (scheduleWeek === 19 || scheduleWeek === 20) return "CFP - Quarterfinals";
  if (scheduleWeek === 18) return "CFP - Round 1";
  return null;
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
