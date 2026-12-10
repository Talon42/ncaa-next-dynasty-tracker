import assert from "node:assert/strict";
import test from "node:test";
import { teamDashboardStats } from "../src/features/dynastyHome/teamDashboardStats.js";

test("team rankings compare eligible FBS teams, use per-game rates and share ties", () => {
  const game = (homeTgid, awayTgid, homeScore, awayScore, extra) => ({ homeTgid, awayTgid, homeScore, awayScore, ...extra });
  const result = teamDashboardStats({
    teamIds: new Set(["1", "3"]),
    teams: [{ tgid: 1, cgid: 1 }, { tgid: 2, cgid: 11 }, { tgid: 3, cgid: 18 }, { tgid: 4, cgid: 2 }, { tgid: 5, cgid: 0 }],
    games: [game(1, 2, 20, 14), game(1, 3, 40, 16), game(4, 2, 8, 20),
      game(5, 1, null, null), game(3, 1, 100, 0, { isExhibition: true })],
    stats: [{ tgid: 1, tsOy: 800, tsdp: 340, tsdy: 260 }, { tgid: 2, tsoy: 800, tsdp: 360, tsdy: 300 },
      { tgid: 3, tsoy: 900 }, { tgid: 4, tsoy: 350 }, { tgid: 5, tsoy: 0 }],
  });
  const byKey = (id) => Object.fromEntries(result.get(id).map(({ key, value, rank }) => [key, [value, rank]]));
  assert.deepEqual(byKey("1"), {
    offPtsPerGame: [30, 1], totOffYpg: [400, 1], defPtsPerGame: [15, 2], defTotYpg: [300, 1],
  });
  assert.deepEqual(byKey("3"), {
    offPtsPerGame: [16, null], totOffYpg: [900, null], defPtsPerGame: [40, null],
  });
});
