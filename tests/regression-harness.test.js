import assert from "node:assert/strict";
import test from "node:test";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm, writeFile, rename, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Report } from "./harness/report.mjs";
import { affectedScope, chooseAffected } from "./harness/selection.mjs";
import { fixtureByRole } from "./harness/fixtures.mjs";
import { activeRosterRows, matchRosterLifecycle, validatePlayers } from "./validators/players.mjs";
import { validateHonors } from "./validators/honors.mjs";
import { validateSchedule, validateCareers } from "./validators/season.mjs";
import { computePlayerCareerTotals } from "../src/features/players/playerCareerStats.js";
import { deriveTeamPerGameStats } from "../src/features/teams/teamStatCalculations.js";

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
      playerIdentitySeasonMap: [{ ...scope, seasonYear: 2026, pgid: "85", playerUid: "right" }],
      playerAllAmericans2: [{ ...scope, seasonYear: 2026, pgid: "85", playerUid: "wrong", cgid: "0", ttyp: 0, ppos: 0 }],
      playerAwards: [],
    },
  });
  assert.deepEqual(r.checks.map((entry) => entry.id), ["AWD-02"]);
});

test("missing player and missing honor cannot hide a source All-American", () => {
  const r = report();
  validateHonors({
    report: r, scope, decoded: { progress: { honorsAvailable: true, seasonIndex: 0 } },
    source: { AAPL: [{ PGID: "85", CGID: "0", TTYP: "0", SEYR: "0", PPOS: "0" }] },
    state: { playerSeasonStats: [], playerIdentitySeasonMap: [], playerAllAmericans2: [], playerAwards: [] },
  });
  assert.ok(r.checks.some((entry) => entry.id === "AWD-02" && entry.scope.entity === "85/0/0"));
});

test("omitted or corrupted coach career bases fail against first-season coach history", () => {
  const coach = { ...scope, ccid: "22", tgid: "1", seasonYear: 2026, careerWins: 31, careerLosses: 18 };
  const app = { buildTeamSeasonWinLossMap: () => new Map(), computeCoachCareerRecord: () => ({ wins: 31, losses: 18 }) };
  const missing = report();
  validateCareers({ report: missing, scope, app, state: { games: [], coaches: [coach], coachCareerBases: [] } });
  assert.ok(missing.checks.some((entry) => entry.id === "COACH-02" && entry.scope.entity === "22"));

  const wrong = report();
  validateCareers({ report: wrong, scope, app, state: { games: [], coaches: [coach],
    coachCareerBases: [{ ...scope, ccid: "22", baseSeasonYear: 2026, baseWins: 0, baseLosses: 18 }] } });
  assert.ok(wrong.checks.some((entry) => entry.id === "COACH-02" && entry.scope.entity === "22"));
});

test("a missing required CFP placeholder fails source-backed schedule validation", () => {
  const r = report();
  validateSchedule({ report: r, scope, source: { SCHD: [{
    SEWN: "19", SGNM: "9", GHTG: "1", GATG: "511", GSTA: "0", GHSC: "0", GASC: "0",
  }], BOWL: [] }, state: { games: [], bowlGames: [] } });
  assert.ok(r.checks.some((entry) => entry.id === "POST-01" && entry.scope.table === "required postseason placeholders"));
});

test("career totals use unique stat keys, preserve maxima, and retain zero games", () => {
  const totals = computePlayerCareerTotals([
    { gpOff: 2, gpDef: 0, passYds: 120, rushTd: 2, fgm: 1, fgLong: 42 },
    { gpOff: 3, gpDef: 1, passYds: 80, rushTd: 1, fgm: 2, fgLong: 51 },
  ]);
  assert.deepEqual({ gpOff: totals.gpOff, gpDef: totals.gpDef, passYds: totals.passYds,
    rushTd: totals.rushTd, fgm: totals.fgm, fgLong: totals.fgLong },
  { gpOff: 5, gpDef: 1, passYds: 200, rushTd: 3, fgm: 3, fgLong: 51 });
  assert.equal(computePlayerCareerTotals([]).fgLong, null);
});

test("team per-game calculations cover populated seasons, mixed-case stats, and zero games", () => {
  assert.deepEqual(deriveTeamPerGameStats({
    tsoy: 401, TSOP: 240, tsor: 161, tsdp: 210, tsdy: 90, tspe: 8,
  }, { games: 3, pointsFor: 87, pointsAgainst: 54 }), {
    defTotYds: 300, defPtsPerGame: 18, offPtsPerGame: 29, passYpg: 80,
    rushYpg: 53.7, totOffYpg: 133.7, defTotYpg: 100, defPassYpg: 70,
    defRushYpg: 30, penPerGame: 2.7,
  });
  assert.equal(deriveTeamPerGameStats({}, {}).offPtsPerGame, null);
});

test("wrong archived score and wrong coach career total produce actionable findings", () => {
  const r = report();
  const game = { ...scope, week: 1, sgnm: 3, homeTgid: "1", awayTgid: "2", homeScore: 17, awayScore: 14 };
  validateSchedule({ report: r, scope, state: { games: [game], bowlGames: [] },
    source: { SCHD: [{ GSTA: "1", SEWN: "1", SGNM: "3", GHTG: "1", GATG: "2", GHSC: "21", GASC: "14" }], BOWL: [] } });
  validateCareers({ report: r, scope, state: { games: [game], coaches: [{ ...scope, ccid: "7", seasonYear: 2026, tgid: "1", careerWins: 22, careerLosses: 3 }],
    coachCareerBases: [{ ...scope, ccid: "7", baseSeasonYear: 2026, baseWins: 22, baseLosses: 3 }] },
    app: { buildTeamSeasonWinLossMap: () => new Map(), computeCoachCareerRecord: () => ({ wins: 23, losses: 3 }) } });
  assert.deepEqual(r.checks.map((entry) => [entry.id, entry.scope.entity]), [["GAME-01", "1/1/2"], ["COACH-03", "7"]]);
});

test("affected selection escalates shared or unknown changes and scopes downstream work", () => {
  assert.equal(chooseAffected(["src/import/decoder/db08.js"]).data, true);
  assert.equal(chooseAffected(null).ui, true);
  assert.equal(chooseAffected(["src/features/standings/conferenceRecords.js"]).suite, "games");
  assert.equal(chooseAffected(["src/features/players/playerCareerStats.js"]).suite, "players");
  assert.equal(chooseAffected(["src/features/players/Player.jsx"]).build, true);
  assert.equal(chooseAffected(["src/features/players/playerCareerStats.js"]).build, false);
  assert.equal(chooseAffected(["src/features/teams/TeamStats.jsx"]).ui, false);
  assert.equal(chooseAffected(["src/app/AppLayout.jsx"]).ui, true);
  assert.equal(chooseAffected(["src/features/players/Player.jsx", "src/features/teams/TeamStats.jsx"]).suite, "all");
  assert.equal(chooseAffected(["src/styles/index.css"]).build, true);
  assert.equal(chooseAffected(["TESTING.md"]).native, true);
});

test("affected scope includes committed, staged, unstaged, renamed, deleted, and untracked paths", async () => {
  const root = await mkdtemp(join(tmpdir(), "dynasty-git-scope-"));
  const git = (...args) => execFileSync("git", args, { cwd: root, stdio: "ignore" });
  try {
    git("init", "-q");
    git("config", "user.name", "Regression Test");
    git("config", "user.email", "test@example.invalid");
    await writeFile(join(root, "committed.js"), "base\n");
    await writeFile(join(root, "rename.js"), "rename\n");
    await writeFile(join(root, "deleted.js"), "delete\n");
    git("add", ".");
    git("commit", "-qm", "base");
    const base = execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();

    await writeFile(join(root, "committed.js"), "committed change\n");
    git("add", "committed.js");
    git("commit", "-qm", "committed change");
    await rename(join(root, "rename.js"), join(root, "renamed.js"));
    git("add", "-A");
    await unlink(join(root, "deleted.js"));
    await writeFile(join(root, "untracked.js"), "untracked\n");

    const scope = affectedScope(base, root);
    assert.equal(scope.baseSha, base);
    assert.deepEqual(scope.paths, ["committed.js", "deleted.js", "renamed.js", "untracked.js"]);
    assert.throws(() => affectedScope(undefined, root));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("scenario fixture roles remain stable when chronological fixtures are extended", () => {
  assert.equal(fixtureByRole("archiveSetup").name, "03_week6");
  assert.equal(fixtureByRole("historicalRepair").name, "04_endseason");
  assert.equal(fixtureByRole("midRecruiting").name, "08_midrecruiting");
  assert.equal(fixtureByRole("rollover").name, "09_newpreseason");
});

test("lifecycle matching uses unique biographies and excludes reused PGIDs", () => {
  const before = { pgid: "117", first: "johnique", last: "thomas", home: "2167", position: "7", classYear: 2 };
  const recycled = { pgid: "117", first: "amarie", last: "archer", home: "12847", position: "6", classYear: 3 };
  const returned = { ...before, classYear: 3 };
  const result = matchRosterLifecycle([before], [recycled, returned]);
  assert.deepEqual(result.pairs, [[before, returned]]);
  assert.equal(result.ambiguous, 0);

  const collision = { ...returned, pgid: "118" };
  const ambiguous = matchRosterLifecycle([before], [returned, collision]);
  assert.equal(ambiguous.pairs.length, 0);
  assert.equal(ambiguous.ambiguous, 1);
  assert.deepEqual(activeRosterRows([
    { PGID: "117", PTYP: "3" },
    { PGID: "117", PTYP: "0" },
    { PGID: "118", PTYP: "3" },
  ]).map((row) => [row.PGID, row.PTYP]), [["117", "0"], ["118", "3"]]);
});
