import assert from "node:assert/strict";
import test from "node:test";
import { schoolScoutingPlayers, schoolScoutingSchemes } from "../src/features/dynastyHome/schoolScoutingData.js";

test("school scouting uses the coach playbook and saved base defense, including zero codes", () => {
  assert.deepEqual(schoolScoutingSchemes({ playbookId: 157, offenseTypeId: 1, baseDefenseId: 0 }),
    { offense: "Veer 'N' Shoot", defense: "3-4" });
  assert.deepEqual(schoolScoutingSchemes({ playbookId: 999, offenseTypeId: 0, baseDefenseId: 2 }),
    { offense: "Option Run", defense: "4-2-5" });
  assert.deepEqual(schoolScoutingSchemes({ baseDefenseId: null, offenseTypeId: null }),
    { offense: undefined, defense: undefined });
});

test("the scout shows designated impact players with at most two earned season stats", () => {
  const impact = [
    { playerUid: "qb", position: 0, povr: 93, passYds: 1401, passTd: 12, passComp: 100 },
    { playerUid: "db", position: 16, povr: 88, defTkl: 20, defSack: 0, defInt: 2 },
    { playerUid: "te", position: 4, povr: 86, recvYds: 0 },
  ];
  const fallback = [{ playerUid: "fallback", stat: { label: "Rush yds", value: 56 } }];
  const scout = schoolScoutingPlayers(impact, fallback);
  assert.equal(scout.designated, true);
  assert.deepEqual(scout.players.map(({ playerUid, overall, stats }) => [playerUid, overall, stats.map(({ value }) => value)]),
    [["qb", 93, [1401, 12]], ["db", 88, [20, 2]], ["te", 86, []]]);
  assert.deepEqual(schoolScoutingPlayers([], fallback), {
    designated: false, players: [{ playerUid: "fallback", stats: [{ label: "Rush yds", value: 56 }] }],
  });
  assert.deepEqual(schoolScoutingPlayers(), { designated: false, players: [] });
});
