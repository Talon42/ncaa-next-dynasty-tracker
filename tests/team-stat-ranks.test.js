import assert from "node:assert/strict";
import test from "node:test";
import { competitionRankLabels } from "../src/utils/competitionRanks.js";
import { orderTeamStatRows } from "../src/features/teams/teamStatValues.js";

test("team stats use competition rank and blank repeats without ranking missing stats", () => {
  const rows = [22, 21, 21, 21, 21, 18, 16, 16, 16, 15, null, ""]
    .map((tspt) => ({ tspt }));
  const descending = orderTeamStatRows(rows, "tspt", "desc");
  assert.deepEqual(descending.rankLabels, [1, 2, "", "", "", 6, 7, "", "", 10, "", ""]);
  const ascending = orderTeamStatRows(rows, "tspt", "asc");
  assert.deepEqual(ascending.sortedRows.map(({ tspt }) => tspt), [15, 16, 16, 16, 18, 21, 21, 21, 21, 22, null, ""]);
  assert.deepEqual(ascending.rankLabels, [10, 7, "", "", 6, 2, "", "", "", 1, "", ""]);
});

test("lower-is-better stats retain rank one for the lowest value and can be filtered", () => {
  const rows = [14, "17", 17, 21, null].map((defPtsPerGame) => ({ defPtsPerGame }));
  assert.deepEqual(orderTeamStatRows(rows, "defPtsPerGame", "asc").rankLabels, [1, 2, "", 4, ""]);
  assert.deepEqual(orderTeamStatRows(rows, "defPtsPerGame", "desc").rankLabels, [4, 2, "", 1, ""]);
  assert.deepEqual(orderTeamStatRows(rows.slice(1), "defPtsPerGame", "asc").rankLabels, [1, "", 3, ""]);
  assert.deepEqual(orderTeamStatRows([{ teamName: "Zoo" }, { teamName: "Air Force" }], "teamName", "asc")
    .sortedRows.map(({ teamName }) => teamName), ["Air Force", "Zoo"]);
});

test("shared ranking keeps tied rows blank across a page boundary", () => {
  const values = [20, 17, 17, 17, 13, null];
  const ranked = competitionRankLabels(values);
  assert.deepEqual(ranked.slice(0, 3), [1, 2, ""]);
  assert.deepEqual(ranked.slice(3), ["", 5, ""]);
  assert.deepEqual(competitionRankLabels([13, 17, 17, 17, 20, null], false), [5, 2, "", "", 1, ""]);
});
