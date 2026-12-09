import { prluLurtFromLuvl } from "./prlu.js";

export const RECRUIT_PITCH_FIELDS = ["WGTP", "WGTL", "WGTY", "WGTS", "WGTC", "WGTA"];

// Template ratings are stored in this order, after the template position.
export const RECRUIT_RATING_PITCH = [
  ["PSTR", 2], ["PAGI", 4], ["PSPD", 0], ["PACC", 2], ["PCTH", 0],
  ["PCAR", 4], ["PBTK", 0], ["PTAK", 4], ["PPBK", 1], ["PRBK", 3],
  ["PKAC", 5], ["PTHP", 3], ["PTHA", 5],
];

// Each term is [rating, baseline, multiplier]. Keep the game's operation order
// and single-precision rounding at the boundaries between tendency bands.
const f32 = Math.fround;
function weightedScore(terms, base = 15) {
  let score = 0;
  for (const [rating, baseline, multiplier] of terms) {
    score = f32(score + f32(f32(rating - baseline) * f32(multiplier)));
  }
  return f32(score + base);
}

function positionScore(position, ratings) {
  const { PSTR, PAGI, PSPD, PACC, PCTH, PCAR, PBTK, PTAK, PPBK, PRBK, PKAC, PTHP, PTHA } = ratings;
  switch (position) {
    case 0: // QB
      return weightedScore([[PSPD, 65, 0.5], [PACC, 65, 0.05], [PAGI, 70, 0.05], [PTHP, 70, -0.15], [PTHA, 75, -0.25]]);
    case 1: { // HB
      const mobility = f32((PSPD + PACC + PAGI) * f32(1 / 3));
      return weightedScore([[mobility, 83, 1.16], [PCAR, 69, -0.05], [PBTK, 67, -0.08], [PSTR, 60, -0.69]]);
    }
    case 2: // FB
      return weightedScore([[PRBK, 49, -0.64], [PPBK, 45, -0.17], [PSTR, 66, -0.28], [PCTH, 57, 0.64], [PAGI, 66, 2]]);
    case 3: // WR
      return weightedScore([[PACC, 82, -0.17], [PSPD, 84, -0.34], [PAGI, 85, -0.13], [PSTR, 51, 0.2], [PCTH, 71, 0.42]]);
    case 4: // TE
      return weightedScore([[PRBK, 52, -0.54], [PPBK, 49, -0.38], [PSTR, 68, -0.15], [PCTH, 63, 0.53], [PAGI, 63, 0.16]]);
    case 5: case 6: case 7: case 8: case 9: // OL
      return weightedScore([[PPBK, 0, 0.152], [PRBK, 0, -0.152]]);
    case 10: case 11: case 12: // DL
      return weightedScore([[PTAK, 77, 0.28], [PSTR, 83, 0.25], [PACC, 57, -0.26], [PSPD, 56, -0.16], [PAGI, 64, -0.42]]);
    case 13: case 15: // OLB
      return weightedScore([[PTAK, 78, -0.3], [PSTR, 72, -0.25], [PACC, 78, 0.15], [PSPD, 74, 0.2], [PAGI, 75, 0.15]], 0);
    case 14: // MLB
      return weightedScore([[PTAK, 81, -0.3], [PSTR, 72, -0.25], [PACC, 78, 0.15], [PSPD, 72, 0.2], [PAGI, 75, 0.15]]);
    case 16: // CB
      return weightedScore([[PTAK, 55, -0.24], [PSTR, 50, -0.5], [PACC, 82, 0.15], [PSPD, 82, 0.4], [PCTH, 61, 0.2], [PAGI, 83, 0.2]]);
    case 17: case 18: // Safety
      return weightedScore([[PTAK, 70, -0.3], [PSTR, 60, -0.2], [PACC, 85, 0.15], [PSPD, 80, 0.2], [PAGI, 85, 0.15]]);
    case 19: case 20: // K/P
      return 99 - PKAC;
    default:
      return null;
  }
}

// NEXT 27 v17.1 calculates the score for the RCAT position. The UI resolves
// the resulting band against the prospect's displayed MRCT position.
export function reconstructRecruitRatings(template, readNumber, ratingLookup) {
  if (!template) return null;
  const [position, ...rawRatings] = template;
  const pitches = RECRUIT_PITCH_FIELDS.map(readNumber);
  const adjustRatings = pitches.every((value) => Number.isInteger(value) && value >= 0 && value <= 100)
    && pitches.reduce((total, value) => total + value, 0) === 100;

  const ratings = {};
  for (const [index, [field, pitch]] of RECRUIT_RATING_PITCH.entries()) {
    const rating = prluLurtFromLuvl(rawRatings[index], ratingLookup);
    ratings[field] = !Number.isInteger(rating) || rating < 0 || rating > 99 ? null : adjustRatings
      ? Math.max(40, Math.min(99, rating + pitches[pitch] % 13 - Math.floor(rating / 10) + 2))
      : rating;
  }
  return { position, ratings };
}

export function calculateRecruitTendencyFromRatings(position, ratings) {
  if (!ratings || Object.values(ratings).some((rating) => rating == null)) return null;
  const score = positionScore(position, ratings);
  return score == null ? null : Math.trunc(Math.max(0, Math.min(29, score)));
}

export function calculateRecruitTendency(template, readNumber, ratingLookup) {
  const reconstructed = reconstructRecruitRatings(template, readNumber, ratingLookup);
  return reconstructed ? calculateRecruitTendencyFromRatings(reconstructed.position, reconstructed.ratings) : null;
}
