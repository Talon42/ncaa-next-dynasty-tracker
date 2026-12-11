import test from "node:test";
import assert from "node:assert/strict";
import { fbsRecords, fbsSeedsByKey } from "../src/domain/records/fbsRecordCatalog.js";
import { addFbsGameMarks, compareFbsMark, fbsTeamIds, nationalBenchmarksExceeded } from "../src/domain/records/fbsRecordMarks.js";
import { recordsForEdition, watchPlayerRecords } from "../src/domain/records/playerRecords.js";

test("published benchmarks have unique keys, source pages and holders; equality does not break a mark", () => {
  assert.equal(fbsRecords.length, 48);
  assert.equal(fbsSeedsByKey.size, fbsRecords.length);
  assert.ok(fbsRecords.every((record) => record.page >= 2 && record.holders.length && record.value > 0));
  const passing = fbsSeedsByKey.get("fbsSeason:passYds");
  assert.equal(passing.value, 5967);
  assert.equal(compareFbsMark(passing, { value: 5966 }), "historical");
  assert.equal(compareFbsMark(passing, { value: 5967 }), "tied");
  assert.equal(compareFbsMark(passing, { value: 5968 }), "beaten");
  assert.equal(compareFbsMark(fbsSeedsByKey.get("fbsGame:passTd"), { value: 100 }), "historical");
});

test("FBS eligibility comes from the season's team type, with legacy conference fallback", () => {
  assert.deepEqual([...fbsTeamIds([
    { tgid: 1, cgid: 6, ttyp: 0 }, { tgid: 2, cgid: 1, ttyp: 1 },
    { tgid: 3, cgid: 5 }, { tgid: 4, cgid: 19 }, { tgid: 245, cgid: 1, ttyp: 0 },
  ])], ["1", "3"]);
});

test("individual game records use proven fields and ignore team totals, exhibitions and mixed touchdowns", () => {
  const marks = addFbsGameMarks(new Map(), {
    eligible: new Set(["1"]), seasonYear: 2028,
    games: [
      { week: 3, homeTgid: "1", awayTgid: "2", homeScore: 105, awayScore: 50,
        boxScore: { standouts: [
          { teamId: "1", sourcePlayerId: 100, name: "FBS QB", kind: "Passing", yards: 742, completions: 52, totalTouchdowns: 30 },
          { teamId: "1", sourcePlayerId: 101, name: "FBS DB", kind: "Defense", tackles: 17, interceptions: 2 },
          { teamId: "1", sourcePlayerId: 102, name: "FBS K", kind: "Kicking", fieldGoalsMade: 4 },
          { teamId: "2", sourcePlayerId: 200, name: "FCS QB", kind: "Passing", yards: 900, completions: 60 },
        ] } },
      { week: 4, homeTgid: "1", awayTgid: "3", homeScore: 0, awayScore: 0, isExhibition: true },
      { week: 5, homeTgid: "1", awayTgid: "3", homeScore: undefined, awayScore: 50 },
    ],
  });
  assert.equal(marks.get("fbsGame:passYds").value, 742);
  assert.equal(marks.get("2/schoolGame:passYds").value, 900);
  assert.equal(marks.get("fbsGame:passTd"), undefined);
  assert.equal(marks.get("1/schoolGame:defTkl").value, 17);
  assert.equal(marks.get("fbsGame:defInt").value, 2);
  assert.equal(marks.get("1/schoolGame:fgm").value, 4);
  assert.equal(marks.get("1/schoolGame:defSack"), undefined);
  assert.equal(marks.has("fbsGame:gameCombined"), false);
  assert.equal(marks.has("fbsTeam:teamPoints"), false);
  assert.equal(marks.has("fbsTeam:teamWins"), false);
  assert.equal(marks.has("fbsTeam:teamYds"), false);
  const exceeded = new Map(nationalBenchmarksExceeded(marks));
  assert.equal(exceeded.get("fbsGame:passYds").holders[0].game.week, 3);
  assert.equal(exceeded.has("fbsGame:passComp"), false);
});

test("an official benchmark establishes the comparison even on the first refresh, then stops duplicate stories", () => {
  const key = "fbsSeason:passYds";
  const makeMark = (value) => new Map([[key, { key, value, scope: "fbsSeason", metric: "passYds",
    holders: [{ playerUid: "q", seasonYear: 2028, identity: "q:2028" }] }]]);
  const watch = watchPlayerRecords(null, makeMark(5990), { seasonYear: 2028, week: 9, benchmarks: fbsSeedsByKey });
  assert.equal(recordsForEdition(watch, 2028, 9)[0].previousValue, 5967);
  const repeat = watchPlayerRecords(watch, makeMark(6035), { seasonYear: 2028, week: 10, benchmarks: fbsSeedsByKey });
  assert.deepEqual(recordsForEdition(repeat, 2028, 10), []);
  assert.equal(watchPlayerRecords(null, makeMark(5967), { seasonYear: 2028, week: 9, benchmarks: fbsSeedsByKey }).editions[2028], undefined);
});
