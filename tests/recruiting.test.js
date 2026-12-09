import assert from "node:assert/strict";
import test from "node:test";
import {
  dynastySeasonToRecruitingClassYear,
  recruitingClassToDynastySeason,
  recruitingRankingLookupYears,
  recruitingRankingStoredYearToClassYear,
} from "../src/domain/recruiting/recruitingClassYear.js";
import { correctRecruitingClassScores } from "../src/domain/recruiting/recruitingClassScores.js";
import { calculateFreshmanRecruitPositionMeans, preferOffseasonRecruitDisplay } from "../src/domain/recruiting/recruitRatingMeans.js";
import { decodeRecruitRating, mergeMissingRecruitRatings } from "../src/domain/recruiting/recruitRatings.js";
import { reconstructRecruitRatings } from "../src/domain/recruiting/recruitTendency.js";

test("2026 prospects and legacy 2026 rankings resolve to the 2027 class", () => {
  assert.equal(dynastySeasonToRecruitingClassYear(2026), 2027);
  assert.equal(recruitingClassToDynastySeason(2027), 2026);
  assert.deepEqual(recruitingRankingLookupYears(2027), [2027, 2026]);
  assert.equal(recruitingRankingStoredYearToClassYear(2026, [2026]), 2027);
  assert.equal(recruitingRankingStoredYearToClassYear(2027, [2026, 2027]), 2027);
});

test("a wrapped ranking score is corrected once while peer scores are retained", () => {
  // Synthetic cohort with a known linear score and independently varying features.
  const peers = Array.from({ length: 40 }, (_, index) => {
    const totalCommitments = 10 + index % 7;
    const threeStarCommitments = 1 + index % 5;
    const fourStarCommitments = index % 4;
    const fiveStarCommitments = index % 3;
    const classAverageHundredths = 260 + (index * 11) % 31;
    return {
      totalCommitments,
      threeStarCommitments,
      fourStarCommitments,
      fiveStarCommitments,
      classAverageHundredths,
      recruitingPointsHundredths: 2000 + totalCommitments * 1000
        + threeStarCommitments * 200 + fourStarCommitments * 400
        + fiveStarCommitments * 600 + classAverageHundredths * 35,
    };
  });
  const wrapped = {
    totalCommitments: 22,
    threeStarCommitments: 4,
    fourStarCommitments: 3,
    fiveStarCommitments: 2,
    classAverageHundredths: 300,
    recruitingPointsHundredths: 37700 - 32768,
  };
  const corrected = correctRecruitingClassScores([...peers, wrapped]);
  assert.deepEqual(corrected.slice(0, -1).map((row) => row.recruitingPointsHundredths),
    peers.map((row) => row.recruitingPointsHundredths));
  assert.equal(corrected.at(-1).recruitingPointsHundredths, 37700);
  assert.equal(corrected.at(-1).overflowCorrected, true);
  assert.deepEqual(correctRecruitingClassScores(corrected), corrected);
});

test("recruit ratings use the game's decoded and pitch-adjusted template values", () => {
  const pitches = { WGTP: 100, WGTL: 0, WGTY: 0, WGTS: 0, WGTC: 0, WGTA: 0 };
  const template = [3, ...Array.from({ length: 13 }, (_, index) => index)];
  const decoded = Array.from({ length: 32 }, (_, index) => 40 + index);
  const result = reconstructRecruitRatings(template, (field) => pitches[field], decoded);

  assert.equal(result.position, 3);
  assert.equal(result.ratings.PSTR, 40); // pitch index 2 is zero; adjusted value is clamped
  assert.equal(result.ratings.PAGI, 40); // pitch index 4 is zero; adjusted value is clamped
  assert.equal(result.ratings.PSPD, 49); // 42 + 100 % 13 - 4 + 2
  assert.equal(reconstructRecruitRatings([3, ...Array(13).fill(60)], () => 0, [41]).ratings.PAGI, null);
});

test("Overall and RCPT attributes decode through the PRLU lookup without coercing missing data", () => {
  const lookup = Array.from({ length: 60 }, (_, index) => 40 + index);
  assert.equal(decodeRecruitRating(26, lookup), 66);
  assert.equal(decodeRecruitRating(null, lookup), null);
  assert.equal(decodeRecruitRating(60, lookup), null);
});

test("freshman position means include the full class, ignore transfers and missing ratings, and deduplicate", () => {
  const recruits = [
    { prid: 1, position: 3, ratings: { PSTR: 80, PAGI: 70 } },
    { prid: 2, position: 3, ratings: { PSTR: 60 } },
    { prid: 3, position: 3, transfer: true, ratings: { PSTR: 99 } },
    { prid: 4, position: 2, ratings: { PSTR: 50 } },
  ];
  const offseason = [
    { prid: 1, position: 3, ratings: { PSTR: 20, PAGI: null } }, // authoritative offseason value
    { prid: 5, position: 3, committed: false, stars: 0, ratings: { PSTR: 40, PAGI: null } },
  ];
  const means = calculateFreshmanRecruitPositionMeans(recruits, offseason);

  assert.equal(means.get(3).PSTR, 40); // offseason 20, recruit 60, offseason-only 40
  assert.equal(means.get(3).PAGI, 70); // null is omitted, never treated as zero
  assert.equal(means.get(2).PSTR, 50);
});

test("protected recruit rating backfill fills gaps while preserving snapshots and unrelated fields", () => {
  const existing = [
    { prid: 1, transfer: false, overall: 28, overallRating: null, position: 3, ratings: { PSPD: 74 }, weekLabel: "newer" },
    { prid: 2, transfer: true, ratings: {} },
  ];
  const incoming = [
    { prid: 1, transfer: false, overallRating: 82, ratings: { PSPD: 41, PSTR: 66 } },
    { prid: 2, transfer: false, overallRating: 90, ratings: { PSTR: 90 } },
  ];
  const updated = mergeMissingRecruitRatings(existing, incoming);
  assert.deepEqual(updated, [{ ...existing[0], overallRating: 82, ratings: { PSPD: 74, PSTR: 66 } }]);
});

test("carried in-season display rows use offseason decoded values without replacing raw Overall", () => {
  const recruit = preferOffseasonRecruitDisplay(
    { prid: 1, overall: 26, overallRating: 66, ratings: { PSPD: 55 } },
    { prid: 1, overall: 26, overallRating: 74, ratings: { PSPD: 83, PSTR: 78 } },
  );
  assert.equal(recruit.overall, 26);
  assert.equal(recruit.overallRating, 74);
  assert.deepEqual(recruit.ratings, { PSPD: 83, PSTR: 78 });
});
