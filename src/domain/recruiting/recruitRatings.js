import { prluLurtFromLuvl } from "./prlu.js";

// Keep this list aligned with the existing player rating bars.
export const RECRUIT_RATING_FIELDS = [
  "PSPD", "PSTR", "PAWR", "PAGI", "PACC", "PCTH", "PCAR", "PJMP", "PBTK",
  "PTAK", "PTHP", "PTHA", "PPBK", "PRBK", "PKPR", "PKAC", "PSTA",
];

export function isValidRecruitRating(value) {
  return Number.isInteger(value) && value >= 0 && value <= 99;
}

export function decodeRecruitRating(value, ratingLookup) {
  if (!Number.isInteger(value)) return null;
  const decoded = prluLurtFromLuvl(value, ratingLookup);
  return isValidRecruitRating(decoded) ? decoded : null;
}

// Fill only missing display data on a protected newer offseason board. All other
// fields and already populated ratings remain from the archived snapshot.
export function mergeMissingRecruitRatings(existingRows, incomingRows) {
  const incomingById = new Map((incomingRows || []).filter((row) => row?.transfer === false)
    .map((row) => [row.prid, row]));
  const rows = [];
  for (const existing of existingRows || []) {
    if (existing?.transfer === true) continue;
    const incoming = incomingById.get(existing?.prid);
    if (!incoming) continue;
    const currentRatings = existing.ratings && typeof existing.ratings === "object" ? existing.ratings : {};
    const mergedRatings = { ...currentRatings };
    let changed = false;
    for (const field of RECRUIT_RATING_FIELDS) {
      if (isValidRecruitRating(mergedRatings[field]) || !isValidRecruitRating(incoming.ratings?.[field])) continue;
      mergedRatings[field] = incoming.ratings[field];
      changed = true;
    }
    const overallRating = isValidRecruitRating(existing.overallRating)
      ? existing.overallRating
      : isValidRecruitRating(incoming.overallRating) ? incoming.overallRating : existing.overallRating;
    if (overallRating !== existing.overallRating) changed = true;
    if (changed) rows.push({ ...existing, ratings: mergedRatings, overallRating });
  }
  return rows;
}
