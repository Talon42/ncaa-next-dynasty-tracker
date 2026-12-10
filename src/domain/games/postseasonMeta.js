const BASE_URL = import.meta.env?.BASE_URL ?? "/";
export const SENIOR_BOWL_LOGO_URL = `${BASE_URL}logos/senior_bowl.png`;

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

  const namedRound = getNamedCfpRound(name);
  if (namedRound) return namedRound;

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

function getNamedCfpRound(name) {
  if (/nat(?:ional)?\.? championship/.test(name)) return "National Championship";
  if (/\bround\s*1\b/.test(name)) return "CFP - Round 1";
  if (/quarterfinal/.test(name)) return "CFP - Quarterfinals";
  if (/semifinal/.test(name)) return "CFP - Semifinals";
  return null;
}

export function getDynastyPostseasonEventGroup(name, bidx) {
  const normalized = normalizeBowlName(name);
  const namedRound = getNamedCfpRound(normalized);
  if (namedRound === "National Championship") return namedRound;
  if (namedRound === "CFP - Round 1") return "CFP First Round";
  if (namedRound === "CFP - Quarterfinals") return "National Quarterfinals";
  if (namedRound === "CFP - Semifinals") return "National Semifinals";
  const explicitRound = normalized.match(/^(?:cfp|college football playoff)\s*-\s*round\s*(\d+)$/);
  if (explicitRound) return `CFP Round ${Number(explicitRound[1])}`;
  if (isSeniorBowl(normalized)) return "Senior Bowl";
  if (/\bchampionship\b/.test(normalized) && !/\b(?:national|nat|cfp|college football playoff)\b/.test(normalized)) {
    return "Conference Championships";
  }
  // NCAA Next's BIDX values represent bracket slots, unlike SEWN which varies with schedule setup.
  const bowlIndex = Number(bidx);
  if (Number.isSafeInteger(bowlIndex)) {
    if (bowlIndex >= 17 && bowlIndex <= 20) return "CFP First Round";
    if (bowlIndex >= 21 && bowlIndex <= 24) return "National Quarterfinals";
    if (bowlIndex >= 25 && bowlIndex <= 26) return "National Semifinals";
    if (bowlIndex === 27) return "National Championship";
  }
  if (/\bbowl\b/.test(normalized)) return "Bowl Games";
  return null;
}

export function getDynastyPostseasonWeekLabel({ week, regularSeasonWeeks, events = [] } = {}) {
  const weekNumber = Number(week);
  if (!Number.isSafeInteger(weekNumber)) return null;
  const weekEvents = events.filter((event) => Number(event.week) === weekNumber);
  const groups = new Set();
  for (const event of weekEvents) {
    const group = getDynastyPostseasonEventGroup(event.name, event.bidx);
    if (!group) {
      return weekNumber > Number(regularSeasonWeeks) ? `Postseason · Week ${weekNumber}` : null;
    }
    groups.add(group);
  }
  if (groups.size) {
    const order = ["Conference Championships", "CFP First Round", "CFP Round 2", "National Quarterfinals",
      "National Semifinals", "National Championship", "Senior Bowl", "Bowl Games"];
    return [...groups].sort((a, b) => order.indexOf(a) - order.indexOf(b)).join(" & ");
  }
  return weekNumber > Number(regularSeasonWeeks) ? `Postseason · Week ${weekNumber}` : null;
}

export function getScheduledPostseasonEvents(bowlRows = [], scheduleRows = [], isSeniorBowlTeam = () => false) {
  const integer = (value) => {
    if (value == null || String(value).trim() === "") return null;
    const number = Number(value);
    return Number.isSafeInteger(number) ? number : null;
  };
  const scheduleSlots = new Set(scheduleRows.flatMap((row) => {
    const week = integer(row.SEWN ?? row.week);
    const sgnm = integer(row.SGNM ?? row.sgnm);
    return week != null && sgnm != null ? [`${week}|${sgnm}`] : [];
  }));
  const eventsBySlot = new Map();
  for (const row of bowlRows) {
    const week = integer(row.SEWN ?? row.sewn);
    const sgnm = integer(row.SGNM ?? row.sgnm);
    const name = String(row.BNME ?? row.bnme ?? "").trim();
    if (week == null || sgnm == null || !name || !scheduleSlots.has(`${week}|${sgnm}`)) continue;
    const bidx = integer(row.BIDX ?? row.bidx);
    eventsBySlot.set(`${week}|${sgnm}`, { week, sgnm, name, bidx });
  }
  for (const row of scheduleRows) {
    const week = integer(row.SEWN ?? row.week);
    const sgnm = integer(row.SGNM ?? row.sgnm);
    const homeTgid = row.GHTG ?? row.homeTgid;
    const awayTgid = row.GATG ?? row.awayTgid;
    if (week == null || sgnm == null || !isSeniorBowlTeam(homeTgid) || !isSeniorBowlTeam(awayTgid)) continue;
    const key = `${week}|${sgnm}`;
    eventsBySlot.set(key, {
      ...eventsBySlot.get(key), week, sgnm, name: "Senior Bowl", bidx: eventsBySlot.get(key)?.bidx ?? null,
    });
  }
  return [...eventsBySlot.values()];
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
