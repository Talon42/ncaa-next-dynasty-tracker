import assert from "node:assert/strict";
import test from "node:test";
import { mergeSchoolCommitmentBoards, schoolCommitmentSource, trackedSchoolCommitments } from "../src/features/dynastyHome/schoolCommitmentData.js";

test("a school edition uses a full board only when the saved board isn't from its future", () => {
  const offseason = { week: 3 };
  const source = (options) => schoolCommitmentSource({ offseason, ...options });
  assert.equal(source({ isCurrent: false }), "tracked");
  assert.equal(source({ isCurrent: true }), "season");
  assert.equal(source({ recruitingWeek: 2 }), "carried");
  assert.equal(source({ recruitingWeek: 3 }), "offseason");
  assert.equal(source({ savePhase: "offseason", isCurrent: true }), "offseason");
  assert.equal(source({ offseason: null, isCurrent: true, savePhase: "offseason" }), "season");
});

test("weekly excerpts include only this school's commitments through the selected week", () => {
  const row = (prid, teamId, nationalRank) => ({ prid, teamId, nationalRank, name: `Prospect ${prid}` });
  const weeks = { 1: [row(1, 51, 20), row(2, 76, 12)], 2: [row(3, 51, 2)], 3: [row(4, 51, 1)] };
  assert.deepEqual(trackedSchoolCommitments(weeks, 2, "51").map(({ prid }) => prid), [3, 1]);
  assert.deepEqual(trackedSchoolCommitments(weeks, 0, "51"), []);
  assert.deepEqual(trackedSchoolCommitments(undefined, 2, "51"), []);
});


test("an offseason board replaces known carryovers despite reassigned IDs and keeps other commitments", () => {
  const commit = (prid, name, extra = {}) => ({
    prid, name, hometownId: 10, stateId: 1, committed: true, committedTeamId: "51", ...extra,
  });
  const before = [commit(93, "Tate Moseley"), commit(17, "Keep Me"), commit(22, "Reassigned Player"),
    commit(24, "Same Name"), commit(25, "Same Name")];
  const after = [commit(30, "Tate Moseley", { inSeason: true }),
    commit(17, "Fresh Name"), commit(77, "Reassigned Player", { inSeason: true, committedTeamId: "90" }),
    commit(85, "Same Name", { inSeason: true }), commit(26047, "Chidera Otutu", { transfer: true }),
    commit(45, "Still Deciding", { committed: false })];
  const result = mergeSchoolCommitmentBoards(before, after);
  assert.equal(result.filter((row) => row.name === "Tate Moseley").length, 1);
  assert.equal(result.find((row) => row.name === "Tate Moseley").prid, 30);
  assert.ok(result.some((row) => row.name === "Keep Me"));
  assert.ok(result.some((row) => row.name === "Fresh Name"));
  assert.equal(result.find((row) => row.name === "Reassigned Player").committedTeamId, "90");
  assert.equal(result.filter((row) => row.name === "Same Name").length, 3);
  assert.equal(result.at(-1).name, "Chidera Otutu");
  assert.ok(!result.some((row) => row.name === "Still Deciding"));
  assert.equal(new Set(result.map((row) => row.commitmentKey)).size, result.length);
});
