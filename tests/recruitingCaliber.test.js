import test from "node:test";
import assert from "node:assert/strict";
import {
  buildRecruitingCaliberCandidates,
  estimatedRecruitingCaliber,
  matchFreshmanRecruitingCaliber,
  mergeRecruitingCaliber,
  recruitingCaliberFromMatch,
} from "../src/domain/players/recruitingCaliber.js";

const actualRecruit = {
  dynastyId: "dynasty", seasonYear: 2026, prid: 77, firstName: "Jose", lastName: "Smith",
  hometownId: 55, position: 4, stars: 4, committedTeamId: "8", transfer: false,
};

test("RCPT star caliber takes precedence over a calculated in-season candidate", () => {
  const candidates = buildRecruitingCaliberCandidates([
    { ...actualRecruit, stars: undefined, overall: 20, committed: true, interestedTeams: [{ tgid: "8", score: 2100 }] },
  ], [actualRecruit]);
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0].stars, 4);
  assert.equal(candidates[0].source, "rcpt");
});

test("matching uses class year, name, hometown and committed team, while recording position drift", () => {
  const [candidate] = buildRecruitingCaliberCandidates([], [actualRecruit]);
  const result = matchFreshmanRecruitingCaliber({
    classYear: 2027, firstName: "JOSÉ", lastName: "Smith", hometownId: "55", tgid: 8, position: 3,
  }, [candidate]);
  assert.equal(result.status, "matched");
  assert.equal(result.positionMatched, false);
  assert.deepEqual(recruitingCaliberFromMatch(result), {
    recruitingCaliberStars: 4,
    recruitingCaliberSource: "rcpt",
    recruitingClassYear: 2027,
    recruitingSourceSeasonYear: 2026,
    recruitingSourcePrid: 77,
    recruitingCaliberPositionMatched: false,
  });
  assert.equal(matchFreshmanRecruitingCaliber({
    classYear: 2027, firstName: "Jose", lastName: "Smith", hometownId: 55, tgid: 9, position: 4,
  }, [candidate]).status, "unmatched");
  assert.equal(matchFreshmanRecruitingCaliber({
    classYear: 2028, firstName: "Jose", lastName: "Smith", hometownId: 55, tgid: 8, position: 4,
  }, [candidate]).status, "unmatched");
});

test("ambiguous recruit candidates are rejected", () => {
  const [candidate] = buildRecruitingCaliberCandidates([], [actualRecruit]);
  assert.equal(matchFreshmanRecruitingCaliber({
    classYear: 2027, firstName: "Jose", lastName: "Smith", hometownId: 55, tgid: 8,
  }, [candidate, { ...candidate, prid: 78 }]).status, "ambiguous");
});

test("transfer prospects cannot supply freshman recruiting caliber", () => {
  assert.deepEqual(buildRecruitingCaliberCandidates([], [
    { ...actualRecruit, prid: 21077, transfer: true },
  ]), []);
  assert.deepEqual(buildRecruitingCaliberCandidates([
    { ...actualRecruit, prid: 21077, overall: 45, committed: true, interestedTeams: [{ tgid: "8", score: 2100 }] },
  ]), []);
});

test("MRCT fallback calculates stars from raw recruit Overall and requires a unique commitment", () => {
  const candidates = buildRecruitingCaliberCandidates([
    { ...actualRecruit, stars: undefined, overall: 31, committed: true, interestedTeams: [{ tgid: "8", score: 2100 }] },
    { ...actualRecruit, prid: 78, overall: 31, committed: true, interestedTeams: [
      { tgid: "8", score: 2100 }, { tgid: "9", score: 2100 },
    ] },
  ]);
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0].stars, 3);
  assert.equal(candidates[0].source, "calculated");
});

test("caliber is career-fixed while stronger verified provenance may upgrade an estimate", () => {
  const estimate = estimatedRecruitingCaliber(25, 2027, 2027);
  assert.equal(estimate.recruitingCaliberStars, 2);
  const verified = recruitingCaliberFromMatch({ status: "matched", candidate: {
    stars: 4, source: "rcpt", classYear: 2027, seasonYear: 2026, prid: 77,
  }, positionMatched: true });
  const actual = mergeRecruitingCaliber({ playerUid: "stable" , ...estimate }, verified);
  assert.equal(actual.recruitingCaliberStars, 4);
  assert.equal(actual.recruitingCaliberSource, "rcpt");

  const afterProgression = mergeRecruitingCaliber(actual, estimatedRecruitingCaliber(45, 2027, 2031));
  assert.equal(afterProgression.recruitingCaliberStars, 4);
  assert.equal(afterProgression.recruitingCaliberSource, "rcpt");
  const afterTransferRecruiting = mergeRecruitingCaliber(actual, {
    ...verified, recruitingCaliberStars: 5, recruitingClassYear: 2032, recruitingCaliberSource: "rcpt",
  });
  assert.equal(afterTransferRecruiting.recruitingCaliberStars, 4);
});
