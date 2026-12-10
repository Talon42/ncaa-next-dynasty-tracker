import assert from "node:assert/strict";
import test from "node:test";
import { activePollForEdition, featuredSeasonStats, pollForEdition, topRatedMatchupPlayers, topSeasonPlayers } from "../src/features/dynastyHome/homeStats.js";

test("headline picks the featured player's stat group before position", () => {
  const player = { position: 1, rushYds: 565, rushAtt: 119, rushTd: 7, recvYds: 41, recvTd: 0, recvCat: 4 };
  assert.deepEqual(featuredSeasonStats({ headline: "Battle for the Big Ten" }, player).map(({ stat, value }) => [stat, value]),
    [["rushYds", 565], ["rushTd", 7], ["rushAtt", 119]]);
  assert.deepEqual(featuredSeasonStats({ headline: "Big catches seal it", summary: "A great rushing day" }, player).map(({ stat }) => stat),
    ["recvYds", "recvTd", "recvCat"]);
  assert.deepEqual(featuredSeasonStats({ headline: "Tough loss" }, { position: 1, rushYds: 0 }), []);
});

test("season leader lists retain just three eligible positive totals per category", () => {
  const rows = [
    { playerUid: "a", pgid: 9, tgid: 99, passYds: 400 },
    { playerUid: "b", pgid: 2, tgid: 1, passYds: 300 },
    { playerUid: "c", pgid: 1, tgid: 1, passYds: 300 },
    { playerUid: "d", pgid: 3, tgid: 1, passYds: 120 },
    { playerUid: "e", pgid: 4, tgid: 1, passYds: 0 },
    { playerUid: "f", pgid: 5, tgid: 1, passYds: 280 },
  ];
  const leaders = topSeasonPlayers(rows, new Set(["1"]));
  assert.deepEqual(leaders[0].players.map(({ playerUid }) => playerUid), ["c", "b", "f"]);
  assert.deepEqual(leaders[1].players, []);
});

test("carried-over Bowl polling stays hidden until a qualifying edition and snapshot", () => {
  const ap = [{ teamId: "70", rank: 1 }];
  const bowl = [{ teamId: "102", rank: 1 }];
  assert.deepEqual(pollForEdition({ week: 0, ap, bowl }, 11), { ap, bowl: [] });
  assert.deepEqual(pollForEdition({ week: 17, ap, bowl }, 10), { ap, bowl: [] });
  assert.deepEqual(pollForEdition({ week: 11, ap, bowl }, 11), { ap, bowl });
});


test("Bowl becomes the default once available, and AP remains selectable", () => {
  const bowl = [{ teamId: "102", rank: 1 }];
  assert.equal(activePollForEdition([], null), "ap");
  assert.equal(activePollForEdition(bowl, null), "bowl");
  assert.equal(activePollForEdition(bowl, "ap"), "ap");
  assert.equal(activePollForEdition([], "bowl"), "ap");
});

test("matchup players use decoded ratings and pick the best of each unit with a relevant stat", () => {
  const result = topRatedMatchupPlayers([
    { tgid: 51, playerUid: "receiver", povr: 92, overall: 104, position: 3, recvYds: 390 },
    { tgid: 51, playerUid: "depth-defender", povr: 90, position: 13, defTkl: 20 },
    { tgid: 51, playerUid: "defender", povr: 91, position: 12, defTkl: 0, defSack: 4 },
    { tgid: 51, playerUid: "kicker", povr: 99, position: 19, fgm: 8 },
    { tgid: 51, playerUid: "raw-only", povr: null, overall: 99, position: 0 },
    { tgid: 51, playerUid: "reserve-receiver", povr: 92, position: 3, recvYds: 500 },
    { tgid: 76, playerUid: "lineman", povr: 93, position: 5, olPancakes: 0 },
    { tgid: 12, playerUid: "unrelated", povr: 99, position: 0, passYds: 900 },
  ], new Set(["51", "76"]));
  assert.deepEqual(result.get("51"), [
    { playerUid: "receiver", overall: 92, position: 3, unit: "offense", stat: { stat: "recvYds", label: "Rec yds", value: 390 } },
    { playerUid: "defender", overall: 91, position: 12, unit: "defense", stat: { stat: "defSack", label: "Sacks", value: 4 } },
  ]);
  assert.deepEqual(result.get("76"), [{ playerUid: "lineman", overall: 93, position: 5, unit: "offense", stat: undefined }]);
  assert.equal(result.has("12"), false);
});
