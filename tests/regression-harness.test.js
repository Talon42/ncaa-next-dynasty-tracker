import assert from "node:assert/strict";
import test from "node:test";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile, rename, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Report } from "./harness/report.mjs";
import { affectedScope, chooseAffected } from "./harness/selection.mjs";
import { cacheFingerprintPaths, fingerprint } from "./harness/cache.mjs";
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

test("a pending CFP matchup validates the kickoff time already stored on its schedule slot", () => {
  const source = { SCHD: [{ SEWN: "19", SGNM: "9", GHTG: "1", GATG: "511", GSTA: "0", GHSC: "0", GASC: "0", GTOD: "720" }],
    BOWL: [{ SEWN: "19", SGNM: "9", BNME: "Orange Bowl" }] };
  const game = { ...scope, seasonYear: scope.year, week: 19, sgnm: 9, homeTgid: "1", awayTgid: "511", homeScore: null, awayScore: null,
    isExhibition: false, bowlName: "Orange Bowl" };
  const state = (kickoffMinutes) => ({ games: [{ ...game, kickoffMinutes }],
    bowlGames: [{ ...scope, seasonYear: scope.year, sewn: 19, sgnm: 9, bnme: "Orange Bowl" }] });
  const good = report();
  validateSchedule({ report: good, scope, source, state: state(720) });
  assert.deepEqual(good.checks, []);
  const bad = report();
  validateSchedule({ report: bad, scope, source, state: state(900) });
  assert.ok(bad.checks.some((entry) => entry.id === "POST-01" && entry.scope.table === "required postseason placeholders"));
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

test("affected selection composes only the checks required by changed contracts", () => {
  assert.equal(chooseAffected(["src/import/decoder/db08.js"]).data, true);
  assert.equal(chooseAffected(["src/import/csvImport.js"]).data, true);
  const recruitingData = chooseAffected(["src/domain/recruiting/recruitRatings.js", "tests/recruiting.test.js"]);
  assert.equal(recruitingData.suite, "recruiting");
  assert.equal(recruitingData.fresh, true);
  assert.equal(recruitingData.ui, undefined);
  assert.equal(chooseAffected(["src/domain/recruiting/recruitingClassScores.js"]).data, true);
  assert.equal(chooseAffected(["src/domain/recruiting/recruitRatings.js", "src/features/players/Player.jsx"]).ui, true);
  assert.equal(chooseAffected(["src/database/db.js", "TESTING.md"]).data, true);
  assert.equal(chooseAffected(null).ui, true);
  assert.equal(chooseAffected(["src/features/standings/conferenceRecords.js"]).suite, "games");
  assert.equal(chooseAffected(["src/features/rankings/CoachesPollRankings.jsx"]).suite, "games");
  assert.equal(chooseAffected(["src/features/players/playerCareerStats.js"]).suite, "players");
  assert.equal(chooseAffected(["src/features/players/Player.jsx"]).build, true);
  assert.equal(chooseAffected(["src/features/players/playerCareerStats.js"]).build, false);
  assert.equal(chooseAffected(["src/features/teams/TeamStats.jsx"]).ui, undefined);
  assert.equal(chooseAffected(["src/app/AppLayout.jsx"]).ui, true);
  assert.equal(chooseAffected(["src/features/players/Player.jsx", "src/features/teams/TeamStats.jsx"]).suite, "all");
  const featureAndComponent = chooseAffected(["src/features/players/Player.jsx", "src/components/filters/CompactFilterMenu.jsx"]);
  assert.equal(featureAndComponent.suite, "players");
  assert.equal(featureAndComponent.uiScenario, "filters");
  assert.equal(featureAndComponent.data, undefined);
  const shellAndComponent = chooseAffected(["src/app/AppLayout.jsx", "src/components/filters/CompactFilterMenu.jsx"]);
  assert.equal(shellAndComponent.uiScenario, "full");
  assert.equal(shellAndComponent.data, undefined);
  const cssDocs = chooseAffected(["src/styles/tables.css", "TESTING.md"]);
  assert.equal(cssDocs.build, true);
  assert.equal(cssDocs.native, undefined);
  assert.equal(cssDocs.data, undefined);
  assert.equal(cssDocs.ui, undefined);
  const featureCss = chooseAffected(["src/features/teams/TeamStats.jsx", "src/styles/tables.css"]);
  assert.equal(featureCss.suite, "teams");
  assert.equal(featureCss.data, undefined);
  assert.equal(featureCss.ui, undefined);
  assert.equal(chooseAffected(["src/components/filters/CompactFilterMenu.jsx"]).uiScenario, "filters");
  assert.equal(chooseAffected(["src/components/filters/CompactFilterMenu.jsx", "src/styles/controls.css"]).data, undefined);
  assert.equal(chooseAffected(["src/app/AppLayout.jsx", "src/styles/shell.css"]).uiScenario, "startup");
  assert.equal(chooseAffected(["tests/harness/browser.mjs"]).data, undefined);
  assert.equal(chooseAffected(["tests/harness/folder.mjs"]).uiScenario, "folder");
  assert.equal(chooseAffected(["tests/harness/selection.mjs", "tests/harness/report.mjs"]).ui, undefined);
  assert.equal(chooseAffected(["tests/harness/run.mjs"]).data, true);
  assert.equal(chooseAffected(["src/features/recruiting/Recruiting.jsx", "src/features/awards/Awards.jsx"]).suite, "all");
  assert.equal(chooseAffected(["src/features/players/Player.jsx", "src/styles/tables.css", "TESTING.md"]).suite, "players");
  assert.equal(chooseAffected(["src/unknown-contract.js"]).data, true);
  assert.equal(chooseAffected(["src/styles/index.css"]).build, true);
  assert.equal(chooseAffected(["TESTING.md"]).native, true);
});

test("archive cache fingerprints data and validation inputs but excludes browser and reporting code", async () => {
  const root = await mkdtemp(join(tmpdir(), "dynasty-cache-scope-"));
  try {
    for (const path of ["src/import", "src/database", "src/domain", "src/services", "src/utils", "public",
      "tests/validators", "tests/fixtures", "tests/harness"]) await mkdir(join(root, path), { recursive: true });
    for (const path of ["package.json", "package-lock.json", "src/import/decoder.js", "tests/fixtures/input.sav",
      "tests/validators/check.mjs", "tests/harness/replay.mjs", "tests/harness/application.js", "tests/harness/fixtures.mjs",
      "tests/harness/node-runtime.mjs", "tests/harness/recovery.mjs", "tests/harness/recruitRatings.mjs",
      "tests/harness/recruitingCaliber.mjs",
      "tests/harness/cache.mjs", "tests/harness/run.mjs", "tests/harness/browser.mjs", "tests/harness/target.mjs",
      "tests/harness/selection.mjs", "tests/harness/report.mjs"]) await writeFile(join(root, path), "baseline");
    const inputs = await cacheFingerprintPaths(root);
    for (const relevant of ["src/import/decoder.js", "tests/fixtures/input.sav", "tests/validators/check.mjs",
      "tests/harness/replay.mjs", "tests/harness/recruitRatings.mjs", "tests/harness/recruitingCaliber.mjs",
      "tests/harness/cache.mjs", "tests/harness/run.mjs"]) {
      assert.ok(inputs.includes(relevant), `${relevant} must invalidate cached archives`);
    }
    for (const unrelated of ["tests/harness/browser.mjs", "tests/harness/selection.mjs", "tests/harness/report.mjs", "tests/harness/target.mjs"]) {
      assert.ok(!inputs.includes(unrelated), `${unrelated} must not invalidate cached archives`);
    }
    const before = await fingerprint(root);
    await writeFile(join(root, "tests/harness/browser.mjs"), "browser-only change");
    assert.equal(await fingerprint(root), before);
    await writeFile(join(root, "src/import/decoder.js"), "decoder change");
    assert.notEqual(await fingerprint(root), before);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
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
    await writeFile(join(root, "staged.js"), "base\n");
    await mkdir(join(root, "src/import"), { recursive: true });
    const importer = join(root, "src/import/csvImport.js");
    const source = "async function importOffseasonRecruiting() { return 1; }\nexport const dispatch = importOffseasonRecruiting;\n";
    await writeFile(importer, source);
    git("add", ".");
    git("commit", "-qm", "base");
    const base = execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();

    await writeFile(join(root, "committed.js"), "committed change\n");
    git("add", "committed.js");
    git("commit", "-qm", "committed change");
    await rename(join(root, "rename.js"), join(root, "renamed.js"));
    await writeFile(join(root, "staged.js"), "staged only\n");
    git("add", "-A");
    await writeFile(join(root, "staged.js"), "base\n");
    await unlink(join(root, "deleted.js"));
    await writeFile(join(root, "untracked.js"), "untracked\n");

    const scope = affectedScope(base, root);
    assert.equal(scope.baseSha, base);
    assert.deepEqual(scope.paths, ["committed.js", "deleted.js", "rename.js", "renamed.js", "staged.js", "untracked.js"]);
    assert.throws(() => affectedScope(undefined, root));

    const scopedSource = source.replace("return 1", "if (true) { return 2; }");
    await writeFile(importer, scopedSource);
    let importerScope = affectedScope(base, root);
    assert.equal(importerScope.recruitingImporterOnly, true);
    const focused = chooseAffected(["src/import/csvImport.js"], importerScope);
    assert.equal(focused.fresh, true);
    assert.equal(focused.suite, "recruiting");
    assert.equal(focused.ui, undefined);
    assert.equal(chooseAffected(importerScope.paths, importerScope).data, true);

    // A staged dispatch change still escalates when unstaged edits restore that line.
    await writeFile(importer, scopedSource.replace("export const dispatch = importOffseasonRecruiting", "export const dispatch = null"));
    git("add", "src/import/csvImport.js");
    await writeFile(importer, scopedSource);
    importerScope = affectedScope(base, root);
    assert.equal(importerScope.recruitingImporterOnly, false);
    assert.equal(chooseAffected(["src/import/csvImport.js"], importerScope).ui, true);

    await writeFile(importer, "async function importOffseasonRecruiting() {");
    assert.equal(affectedScope(base, root).recruitingImporterOnly, false);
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
