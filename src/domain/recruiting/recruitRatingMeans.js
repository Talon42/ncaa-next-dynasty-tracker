import { RECRUIT_RATING_FIELDS, isValidRecruitRating } from "./recruitRatings.js";

// Use each freshman prospect once, preferring valid RCPT values for carried recruits.
export function calculateFreshmanRecruitPositionMeans(recruits, offseasonRecruits) {
  const prospectsById = new Map();
  for (const recruit of recruits || []) {
    if (!recruit || recruit.transfer === true || !Number.isInteger(recruit.position) || !Number.isInteger(recruit.prid)) continue;
    prospectsById.set(recruit.prid, recruit);
  }
  for (const recruit of offseasonRecruits || []) {
    if (!recruit || recruit.transfer === true || !Number.isInteger(recruit.position) || !Number.isInteger(recruit.prid)) continue;
    const current = prospectsById.get(recruit.prid);
    if (!current) {
      prospectsById.set(recruit.prid, recruit);
      continue;
    }
    // RCPT is the authoritative offseason snapshot for the final class comparison.
    // Use its valid values field by field, falling back only when it lacks a value.
    const ratings = { ...(current.ratings || {}) };
    for (const field of RECRUIT_RATING_FIELDS) {
      if (isValidRecruitRating(recruit.ratings?.[field])) ratings[field] = recruit.ratings[field];
    }
    prospectsById.set(recruit.prid, { ...current, ...recruit, ratings });
  }

  const totalsByPosition = new Map();
  for (const recruit of prospectsById.values()) {
    let attributes = totalsByPosition.get(recruit.position);
    if (!attributes) {
      attributes = new Map(RECRUIT_RATING_FIELDS.map((field) => [field, { total: 0, count: 0 }]));
      totalsByPosition.set(recruit.position, attributes);
    }
    for (const field of RECRUIT_RATING_FIELDS) {
      const rating = recruit.ratings?.[field];
      if (!isValidRecruitRating(rating)) continue;
      const attribute = attributes.get(field);
      attribute.total += rating;
      attribute.count += 1;
    }
  }

  return new Map([...totalsByPosition].map(([position, attributes]) => [position,
    Object.fromEntries([...attributes].map(([field, { total, count }]) => [field, count ? total / count : null])),
  ]));
}

export function preferOffseasonRecruitDisplay(inSeasonRecruit, offseasonRecruit) {
  if (!offseasonRecruit) return inSeasonRecruit;
  const ratings = { ...(inSeasonRecruit?.ratings || {}) };
  for (const field of RECRUIT_RATING_FIELDS) {
    if (isValidRecruitRating(offseasonRecruit.ratings?.[field])) ratings[field] = offseasonRecruit.ratings[field];
  }
  return {
    ...inSeasonRecruit,
    nationalRank: offseasonRecruit.nationalRank ?? inSeasonRecruit.nationalRank,
    positionRank: offseasonRecruit.positionRank ?? inSeasonRecruit.positionRank,
    recruitingOriginalPosition: offseasonRecruit.position ?? inSeasonRecruit.recruitingOriginalPosition
      ?? inSeasonRecruit.position,
    overallRating: isValidRecruitRating(offseasonRecruit.overallRating)
      ? offseasonRecruit.overallRating : inSeasonRecruit?.overallRating,
    ratings,
  };
}
