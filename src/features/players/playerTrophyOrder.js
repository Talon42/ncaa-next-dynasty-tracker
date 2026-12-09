const TROPHY_TYPE_ORDER = new Map([
  ["prideSticker", 0],
  ["captain", 1],
  ["conferenceHonor", 2],
  ["nationalAllAmerican", 3],
  ["award", 4],
  ["heisman", 5],
]);

const GROUPED_TROPHY_TYPES = new Set([
  "conferenceHonor",
  "nationalAllAmerican",
  "award",
  "heisman",
]);

function compareIdentifiers(a, b) {
  return String(a ?? "").localeCompare(String(b ?? ""), undefined, {
    numeric: true,
    sensitivity: "base",
  });
}

export function orderPlayerTrophyBadges(badges = []) {
  return [...badges].sort((a, b) => {
    const aRank = TROPHY_TYPE_ORDER.get(a.type) ?? Number.MAX_SAFE_INTEGER;
    const bRank = TROPHY_TYPE_ORDER.get(b.type) ?? Number.MAX_SAFE_INTEGER;
    if (aRank !== bRank) return aRank - bRank;

    if (GROUPED_TROPHY_TYPES.has(a.type)) {
      const groupOrder = compareIdentifiers(a.groupKey, b.groupKey);
      if (groupOrder) return groupOrder;
    }

    const yearOrder = (Number(a.seasonYear) || 0) - (Number(b.seasonYear) || 0);
    if (yearOrder) return yearOrder;
    return compareIdentifiers(a.key, b.key);
  });
}
