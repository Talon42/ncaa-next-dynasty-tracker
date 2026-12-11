import assert from "node:assert/strict";
import test from "node:test";
import { scheduleWeekForSelection } from "../src/features/schedule/scheduleWeekForSelection.js";

test("schedule defaults to the loaded week, or the closest available week when idle", () => {
  assert.equal(scheduleWeekForSelection([0, 1, 5, 6, 7], null, 6), "6");
  assert.equal(scheduleWeekForSelection([0, 1, 5, 6, 7], null, 24), "7");
  assert.equal(scheduleWeekForSelection([1, 5, 6], null, 0), "1");
  assert.equal(scheduleWeekForSelection([1, 5, 6], null, null), "All");
  assert.equal(scheduleWeekForSelection([], null, 6), "All");
});

test("explicit edition links and an All Weeks choice override the active week", () => {
  assert.equal(scheduleWeekForSelection([0, 1, 5, 6, 7], "5", 6), "5");
  assert.equal(scheduleWeekForSelection([0, 1, 5, 6, 7], "0", 6), "0");
  assert.equal(scheduleWeekForSelection([0, 1, 5, 6, 7], "All", 6), "All");
  assert.equal(scheduleWeekForSelection([0, 1, 5, 6, 7], "3", 6), "All");
  assert.equal(scheduleWeekForSelection([0, 1, 5, 6, 7], "", 6), "All");
});
