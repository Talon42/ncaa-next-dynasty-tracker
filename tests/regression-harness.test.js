import assert from "node:assert/strict";
import test from "node:test";
import { Report } from "./harness/report.mjs";
import { chooseAffected } from "./harness/selection.mjs";
import { validatePlayers } from "./validators/players.mjs";
import { validateHonors } from "./validators/honors.mjs";
import { validateSchedule, validateCareers } from "./validators/season.mjs";

const scope = { scenario: "deliberate snapshot corruption", dynastyId: "fixture", year: 2026 };

function report() {
  const result = new Report("unit", []);
  result.step(scope);
  return result;
}

test("missing active roster member is reported by name and key", () => {
  const r = report();
  validatePlayers({
    report: r, scope, state: { playerIdentities: [], playerSeasonStats: [], playerIdentitySeasonMap: [] },
    decoded: { progress: { seasonIndex: 0 } }, source: {
      PLAY: [{ PGID: "85", FirstName: "Fixture", LastName: "Player", RCHD: "1", PPOS: "0" }], PRLU: [],
    },
  });
  const issue = r.checks.find((entry) => entry.id === "PLY-01" && entry.scope.entity === "85");
  assert.equal(issue?.expected.firstName, "Fixture");
  assert.equal(issue?.actual, null);
});

test("wrong honor UID fails even when the visible award count is correct", () => {
  const r = report();
  validateHonors({
    report: r, scope, decoded: { progress: { honorsAvailable: true, seasonIndex: 0 } },
    source: { AAPL: [{ PGID: "85", CGID: "0", TTYP: "0", SEYR: "0", PPOS: "0" }] },
    state: {
      playerSeasonStats: [{ ...scope, seasonYear: 2026, pgid: "85", playerUid: "right" }],
      playerAllAmericans2: [{ ...scope, seasonYear: 2026, pgid: "85", playerUid: "wrong", cgid: "0", ttyp: 0, ppos: 0 }],
      playerAwards: [],
    },
  });
  assert.deepEqual(r.checks.map((entry) => entry.id), ["AWD-02"]);
});

test("wrong archived score and wrong coach career total produce actionable findings", () => {
  const r = report();
  const game = { ...scope, week: 1, sgnm: 3, homeTgid: "1", awayTgid: "2", homeScore: 17, awayScore: 14 };
  validateSchedule({ report: r, scope, state: { games: [game], bowlGames: [] },
    source: { SCHD: [{ GSTA: "1", SEWN: "1", SGNM: "3", GHTG: "1", GATG: "2", GHSC: "21", GASC: "14" }], BOWL: [] } });
  validateCareers({ report: r, scope, state: { games: [game], coaches: [],
    coachCareerBases: [{ ...scope, ccid: "7", baseSeasonYear: 2026, baseWins: 22, baseLosses: 3 }] },
    app: { buildTeamSeasonWinLossMap: () => new Map(), computeCoachCareerRecord: () => ({ wins: 23, losses: 3 }) } });
  assert.deepEqual(r.checks.map((entry) => [entry.id, entry.scope.entity]), [["GAME-01", "1/1/2"], ["COACH-03", "7"]]);
});

test("affected selection escalates shared or unknown changes and scopes downstream work", () => {
  assert.equal(chooseAffected(["src/import/decoder/db08.js"]).data, true);
  assert.equal(chooseAffected(null).ui, true);
  assert.equal(chooseAffected(["src/features/standings/conferenceRecords.js"]).suite, "games");
  assert.equal(chooseAffected(["src/styles/index.css"]).build, true);
  assert.equal(chooseAffected(["TESTING.md"]).native, true);
});
