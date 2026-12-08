import assert from "node:assert/strict";
import test from "node:test";
import {
  dynastySeasonToRecruitingClassYear,
  recruitingClassToDynastySeason,
  recruitingRankingLookupYears,
  recruitingRankingStoredYearToClassYear,
} from "../src/domain/recruiting/recruitingClassYear.js";
import { correctRecruitingClassScores } from "../src/domain/recruiting/recruitingClassScores.js";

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
