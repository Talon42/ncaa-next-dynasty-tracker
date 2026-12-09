import { RECRUIT_RATING_PITCH } from "./recruitTendency.js";

const validRating = (value) => Number.isInteger(value) && value >= 0 && value <= 99;

// Use each freshman prospect once. MRCT ratings take precedence when an in-season
// prospect is also present in the offseason board, whose RCPT row has no ratings.
export function calculateFreshmanRecruitPositionMeans(recruits, offseasonRecruits) {
  const prospectsById = new Map();
  for (const recruit of [...(recruits || []), ...(offseasonRecruits || [])]) {
    if (!recruit || recruit.transfer === true || !Number.isInteger(recruit.position) || !Number.isInteger(recruit.prid)) continue;
    const current = prospectsById.get(recruit.prid);
    const validCount = (ratings) => RECRUIT_RATING_PITCH.reduce(
      (count, [field]) => count + (validRating(ratings?.[field]) ? 1 : 0), 0,
    );
    if (!current || validCount(recruit.ratings) > validCount(current.ratings)) {
      prospectsById.set(recruit.prid, recruit);
    }
  }

  const totalsByPosition = new Map();
  for (const recruit of prospectsById.values()) {
    let attributes = totalsByPosition.get(recruit.position);
    if (!attributes) {
      attributes = new Map(RECRUIT_RATING_PITCH.map(([field]) => [field, { total: 0, count: 0 }]));
      totalsByPosition.set(recruit.position, attributes);
    }
    for (const [field] of RECRUIT_RATING_PITCH) {
      const rating = recruit.ratings?.[field];
      if (!validRating(rating)) continue;
      const attribute = attributes.get(field);
      attribute.total += rating;
      attribute.count += 1;
    }
  }

  return new Map([...totalsByPosition].map(([position, attributes]) => [position,
    Object.fromEntries([...attributes].map(([field, { total, count }]) => [field, count ? total / count : null])),
  ]));
}
