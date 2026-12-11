import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { selectHomeEdition } from "../src/features/dynastyHome/weeklyEdition.js";
import { extractDb08ChunksFromDynastySave } from "../src/import/decoder/extractDynastyDb.js";
import { parseDb08TableDirectory, sliceDb08TableBytes } from "../src/import/decoder/db08.js";
import { decodeTableWithLayout } from "../src/import/decoder/decodeWithLayout.js";
import { archiveInSeasonCommitments, offseasonCommitmentWeeks } from "../src/domain/recruiting/weeklyRecruitCommitments.js";

const schools = new Set(["7", "8"]);
const board = (committedIds) => [1, 2, 3].map((prid) => ({
  prid, firstName: "Test", lastName: String(prid), hometownId: 1, stateId: 5,
  position: 0, overall: 51 - 4 * prid, overallRating: 83 - 2 * prid,
  interestedTeams: [{ tgid: "7" }], committed: committedIds.includes(prid),
}));
const progress = (week) => ({ week, regularSeasonWeeks: 15, dynastyPhase: { name: week ? "season" : "preseason" } });

test("in-season commitments require consecutive saves and survive reloads and skipped weeks", () => {
  let saved = archiveInSeasonCommitments(undefined, progress(5), board([1]), schools);
  assert.equal(saved.weeks[5], undefined);
  saved = JSON.parse(JSON.stringify(saved));
  saved = archiveInSeasonCommitments(saved, progress(6), board([1, 3]), schools);
  assert.deepEqual(saved.weeks[6], [{
    prid: 3, name: "Test 3", overallRating: 77, position: 0, athlete: false, stars: 4, nationalRank: 3, teamId: "7", hometownId: 1, stateId: 5,
  }]);
  saved = archiveInSeasonCommitments(saved, progress(6), board([1, 2, 3]), schools);
  assert.deepEqual(saved.weeks[6].map((r) => r.nationalRank), [2, 3]);
  saved = archiveInSeasonCommitments(saved, progress(9), board([1, 2, 3]), schools);
  assert.equal(saved.weeks[9], undefined);
  assert.deepEqual(saved.weeks[6].map((r) => r.prid), [2, 3]);
  assert.equal(archiveInSeasonCommitments(saved, progress(7), board([1]), schools), saved);
  assert.equal(archiveInSeasonCommitments(saved, progress(16), board([1]), schools), saved);
});

test("a regenerated in-season board resets the comparison; first empty boards are distinguishable", () => {
  const empty = archiveInSeasonCommitments(undefined, progress(1), board([]), schools);
  assert.deepEqual(empty.weeks[1], []);
  const regenerated = board([1]).map((row, index) => index === 2 ? { ...row, lastName: "New" } : row);
  const next = archiveInSeasonCommitments(empty, progress(2), regenerated, schools);
  assert.equal(next.weeks[2], undefined);
  assert.deepEqual(next.weeks[1], []);
});

test("offseason reports exclude carried signings, losing offers, transfers, and the still-open week", () => {
  const prospects = board([1, 2, 3]).map((row) => ({ ...row, stars: 5, committedTeamId: "7" }));
  prospects.push({ ...prospects[0], prid: 22000, transfer: true });
  prospects[1].inSeason = true;
  const weekRows = [
    { prid: 1, week: 1, committed: true, teamId: "8" },
    { prid: 1, week: 2, committed: true, teamId: "7" },
    { prid: 1, week: 3, committed: true, teamId: "7" },
    { prid: 2, week: 1, committed: true, teamId: "7" },
    { prid: 3, week: 3, committed: true, teamId: "7" },
    { prid: 22000, week: 2, committed: true, teamId: "7" },
  ];
  const saved = offseasonCommitmentWeeks(prospects, weekRows, 3, schools);
  assert.deepEqual(saved[1], []);
  assert.deepEqual(saved[2].map((row) => [row.prid, row.nationalRank]), [[1, 1]]);
  assert.equal(saved[3], undefined);
});

test("real mid-recruiting save yields exact cohorts and PRLU ratings", () => {
  const { db1Bytes, db2Bytes } = extractDb08ChunksFromDynastySave(
    readFileSync(new URL("./fixtures/saves/08_midrecruiting", import.meta.url)),
  );
  const rows = (bytes, table, fields) => {
    const db = parseDb08TableDirectory(bytes).byName;
    return decodeTableWithLayout(sliceDb08TableBytes(bytes, db.get(table)), fields);
  };
  const rcwk = rows(db2Bytes, "RCWK", ["PRID", "TGID", "RCWK", "RCCM"]);
  const priorSeasonIds = new Set(rcwk.filter((row) => row.RCWK === 0).map((row) => row.PRID));
  const committedTeams = new Map(rows(db2Bytes, "RCPR", ["PRID", "PTCM"]).map((row) => [row.PRID, row.PTCM]));
  const rating = new Map(rows(db1Bytes, "PRLU", ["LUVL", "LURT"]).map((row) => [row.LUVL, row.LURT]));
  const teams = new Set(rows(db1Bytes, "TEAM", ["TGID"]).map((row) => String(row.TGID)));
  const prospects = rows(db2Bytes, "RCPT", ["PRID", "PFNA", "PLNA", "PPOS", "POVR", "RCCB", "RCRK"]).map((row) => ({
    prid: row.PRID, firstName: row.PFNA, lastName: row.PLNA, position: row.PPOS,
    overall: row.POVR, overallRating: rating.get(row.POVR), positionRank: row.RCRK, stars: row.RCCB,
    committedTeamId: String(committedTeams.get(row.PRID)), inSeason: priorSeasonIds.has(row.PRID), transfer: row.PRID >= 21000,
  }));
  const saved = offseasonCommitmentWeeks(prospects,
    rcwk.map((row) => ({ prid: row.PRID, week: row.RCWK, committed: row.RCCM === 1, teamId: String(row.TGID) })),
    3, teams,
  );
  assert.deepEqual(Object.keys(saved), ["1", "2"]);
  for (const [key, list] of Object.entries(saved)) {
    assert.equal(list.length, 6);
    for (const [index, row] of list.entries()) {
      assert.ok(rcwk.some((entry) => entry.PRID === row.prid && String(entry.TGID) === row.teamId &&
        entry.RCWK === Number(key) && entry.RCCM === 1));
      assert.ok(!priorSeasonIds.has(row.prid) && row.prid < 21000);
      assert.ok(row.overallRating > 55);
      assert.ok(!index || row.nationalRank > list[index - 1].nationalRank);
    }
  }
});


test("the main edition picker distinguishes a recruiting week from the same-numbered game week", () => {
  const weeks = [24, 6, 2, 1, 0];
  const archived = { commitmentWeeks: { 1: [], 2: [] } };
  assert.deepEqual(selectHomeEdition(weeks, archived, 3, null), {
    week: 24, recruitingWeek: 3, recruitingWeeks: [3, 2, 1], value: "recruiting-3",
  });
  assert.deepEqual(selectHomeEdition(weeks, archived, 3, "recruiting-2"), {
    week: 24, recruitingWeek: 2, recruitingWeeks: [3, 2, 1], value: "recruiting-2",
  });
  assert.deepEqual(selectHomeEdition(weeks, archived, 3, "2"), {
    week: 2, recruitingWeek: null, recruitingWeeks: [3, 2, 1], value: "2",
  });
  assert.deepEqual(selectHomeEdition(weeks, archived, null, "recruiting-1"), {
    week: 24, recruitingWeek: 1, recruitingWeeks: [2, 1], value: "recruiting-1",
  });
});

test("a saved full recruiting board stays selectable after the dynasty advances to next season", () => {
  const edition = selectHomeEdition([24, 6, 0], { week: 3, commitmentWeeks: { 1: [], 2: [] } }, null, "recruiting-3");
  assert.deepEqual(edition, { week: 24, recruitingWeek: 3, recruitingWeeks: [3, 2, 1], value: "recruiting-3" });
});
