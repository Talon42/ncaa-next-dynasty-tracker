import test from "node:test";
import assert from "node:assert/strict";
import {
  actualSeasonLabel,
  compactSeasonRange,
  uniqueActualSeasonYears,
} from "../src/features/coaches/coachTrophySeasons.js";

test("coach trophy labels skip missing seasons and never synthesize a year", () => {
  assert.equal(actualSeasonLabel(null), null);
  assert.equal(actualSeasonLabel(""), null);
  assert.equal(actualSeasonLabel("unknown"), null);
  assert.deepEqual(uniqueActualSeasonYears([2022, null, "", "2022", 2024]), [2022, 2024]);
});

test("coach trophy stacks compact consecutive recorded seasons without filling gaps", () => {
  assert.equal(compactSeasonRange([2020, 2021, 2022, 2024]), "2020\u20132022, 2024");
  assert.equal(compactSeasonRange([2024]), "2024");
  assert.equal(compactSeasonRange([]), null);
});
