import assert from "node:assert/strict";
import test from "node:test";
import { schoolCommitmentSource, trackedSchoolCommitments } from "../src/features/dynastyHome/schoolCommitments.js";

test("a school edition uses a full board only when the saved board isn't from its future", () => {
  const offseason = { week: 3 };
  const source = (options) => schoolCommitmentSource({ offseason, ...options });
  assert.equal(source({ isCurrent: false }), "tracked");
  assert.equal(source({ isCurrent: true }), "season");
  assert.equal(source({ recruitingWeek: 2 }), "tracked");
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
