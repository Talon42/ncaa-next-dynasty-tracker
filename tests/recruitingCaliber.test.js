import test from "node:test";
import assert from "node:assert/strict";
import { withApplication } from "./harness/node-runtime.mjs";
import {
  buildRecruitingCaliberCandidates,
  estimatedRecruitingCaliber,
  estimatedRecruitingCaliberFromDecodedOverall,
  matchFreshmanRecruitingCaliber,
  mergeRecruitingCaliber,
  recruitingCaliberFromMatch,
} from "../src/domain/players/recruitingCaliber.js";
import { rankFreshmanRecruitingClass } from "../src/domain/recruiting/recruitingProspectRanks.js";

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
    recruitingNationalRank: 1,
    recruitingPositionRank: 1,
    recruitingOriginalPosition: 4,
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

test("decoded legacy Overall uses PRLU-equivalent recruiting star boundaries", () => {
  assert.deepEqual([61, 62, 69, 70, 75, 76, 83, 84].map((overall) =>
    estimatedRecruitingCaliberFromDecodedOverall(overall, 2027, 2027)?.recruitingCaliberStars),
  [1, 2, 2, 3, 3, 4, 4, 5]);
  assert.equal(estimatedRecruitingCaliberFromDecodedOverall(39, 2027, 2027), null);
  assert.equal(estimatedRecruitingCaliberFromDecodedOverall(null, 2027, 2027), null);
});

test("profile reconciliation estimates from the earliest persisted legacy rating", async () => {
  await withApplication(async (app) => {
    const dynastyId = await app.createDynasty({ name: "Legacy caliber", startYear: 2027 });
    const playerUid = "legacy-roster-player";
    await app.db.playerIdentities.put({
      dynastyId, playerUid, firstName: "Legacy", lastName: "Player", hometown: "55",
    });
    const earliest = {
      dynastyId, playerUid, seasonYear: 2027, pgid: "680", tgid: "8", position: 4, classYear: 0,
      povr: 62,
    };
    assert.equal(Object.hasOwn(earliest, "overall"), false);
    await app.db.playerSeasonStats.bulkPut([
      earliest,
      { ...earliest, seasonYear: 2030, pgid: "680", classYear: 3, overall: 44, povr: 84 },
    ]);

    const key = [dynastyId, playerUid];
    const existing = await app.db.playerIdentities.get(key);
    const identity = await app.resolveProfileRecruitingCaliber(dynastyId, existing,
      await app.db.playerSeasonStats.where("[dynastyId+playerUid]").equals(key).toArray());
    assert.deepEqual({ ...existing, ...identity }, await app.db.playerIdentities.get(key));
    assert.deepEqual([
      identity.recruitingCaliberStars,
      identity.recruitingCaliberSource,
      identity.recruitingClassYear,
      identity.recruitingSourceSeasonYear,
    ], [2, "estimated", 2027, 2027]);
  });
});

test("class ranking excludes transfers, uses board tie-breaks, and keeps RCPT positional rank", () => {
  const ranked = rankFreshmanRecruitingClass([
    { prid: 3, name: "Zulu", position: 4, stars: 4, overall: 30, positionRank: 1 },
    { prid: 2, name: "Alpha", position: 4, stars: 4, overall: 30, positionRank: 1 },
    { prid: 1, name: "Top Star", position: 4, stars: 5, overall: 20, positionRank: 3 },
    { prid: 21001, name: "Transfer", position: 4, stars: 5, overall: 59, transfer: true },
  ]);
  assert.deepEqual(ranked.map(({ prid, nationalRank, positionRank }) => [prid, nationalRank, positionRank]), [
    [1, 1, 3], [2, 2, 1], [3, 3, 1],
  ]);
});

test("reconciliation backfills missing ranks on RCPT identities using the full class", async () => {
  await withApplication(async (app) => {
    const dynastyId = await app.createDynasty({ name: "Class rank repair", startYear: 2027 });
    const playerUid = "verified-freshman";
    await app.db.playerIdentities.put({
      dynastyId, playerUid, firstName: "Fresh", lastName: "Player", hometown: "55",
      recruitingCaliberStars: 4, recruitingCaliberSource: "rcpt", recruitingClassYear: 2027,
      recruitingSourceSeasonYear: 2026, recruitingSourcePrid: 77,
    });
    await app.db.playerSeasonStats.put({
      dynastyId, playerUid, seasonYear: 2027, pgid: "680", tgid: "8", position: 5, classYear: 0,
      overall: 30, povr: 70,
    });
    await app.db.playerSeasonStats.put({
      dynastyId, playerUid, seasonYear: 2030, pgid: "680", tgid: "12", position: 3, classYear: 3,
      overall: 59, povr: 99,
    });
    const classRows = [
      { prid: 77, firstName: "Fresh", lastName: "Player", hometownId: 55, position: 4, overall: 30, stars: 4, positionRank: 0 },
      { prid: 78, firstName: "Top", lastName: "Star", hometownId: 1, position: 4, overall: 20, stars: 5, positionRank: 2 },
      { prid: 79, firstName: "Better", lastName: "Overall", hometownId: 2, position: 4, overall: 36, stars: 4 },
      { prid: 21077, firstName: "Transfer", lastName: "Player", hometownId: 55, position: 4, overall: 59, stars: 5, transfer: true },
    ];
    await app.db.offseasonRecruits.bulkPut(classRows.map((row) => ({
      dynastyId, seasonYear: 2026, committedTeamId: "8", transfer: false, ...row,
    })).map((row) => row.prid >= 21000 ? { ...row, transfer: true } : row));
    await app.db.recruits.put({
      dynastyId, seasonYear: 2026, prid: 77, firstName: "Fresh", lastName: "Player", hometownId: 55,
      position: 5, overall: 59, committed: true, interestedTeams: [{ tgid: "8", score: 2100 }],
    });

    const key = [dynastyId, playerUid];
    const existing = await app.db.playerIdentities.get(key);
    const identity = await app.resolveProfileRecruitingCaliber(dynastyId, existing,
      await app.db.playerSeasonStats.where("[dynastyId+playerUid]").equals(key).toArray());
    assert.deepEqual({ ...existing, ...identity }, await app.db.playerIdentities.get(key));
    assert.deepEqual([
      identity.recruitingCaliberStars, identity.recruitingCaliberSource,
      identity.recruitingNationalRank, identity.recruitingPositionRank,
      identity.recruitingOriginalPosition,
    ], [4, "rcpt", 3, 1, 4]);
  });
});
