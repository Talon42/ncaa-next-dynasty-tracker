import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";
import { Report, timed } from "./report.mjs";
import { readFixtures, decodeFixture, fixtureByRole } from "./fixtures.mjs";
import { affectedScope, chooseAffected, targetedSuites } from "./selection.mjs";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { suite: { type: "string" }, base: { type: "string" }, scenario: { type: "string" }, "no-cache": { type: "boolean" } },
});
const mode = positionals[0] ?? "dynasty";
const scenario = values.scenario ?? (mode === "ui" ? positionals[1] : undefined);
if (positionals.length > (mode === "ui" && positionals[1] && !values.scenario ? 2 : 1) || !["dynasty", "affected", "ui", "all"].includes(mode)
  || (values.suite && (mode !== "dynasty" || !targetedSuites.includes(values.suite)))
  || (values.base && mode !== "affected")
  || (scenario && (mode !== "ui" || !["startup", "filters", "folder", "full"].includes(scenario)))) {
  console.error("Usage: node tests/harness/run.mjs [dynasty|affected|ui|all] [--suite <domain>] [--base <ref>] [--scenario <startup|filters|folder|full>] [--no-cache]");
  process.exit(2);
}

let options;
if (mode === "affected") {
  let scope;
  try { scope = affectedScope(values.base); } catch { /* unknown change scope */ }
  options = chooseAffected(scope?.paths ?? null, scope);
  if (scope) {
    options.selection = `Base ${scope.baseRef} resolved to ${scope.baseSha}; changed paths: ${scope.paths.length ? scope.paths.join(", ") : "none"}`;
  }
} else {
  options = {
    native: mode === "all", data: mode === "all" || (mode === "dynasty" && !values.suite),
    ui: mode === "ui" || mode === "all", suite: values.suite, reason: "Explicit " + mode + " mode",
  };
}

const report = new Report(values.suite ? "dynasty-" + values.suite : mode, [options.reason]);
if (options.selection) report.selection.push(options.selection);
if (scenario) options.uiScenario = scenario;
const stageBudget = { native: 5_000, build: 10_000, data: 70_000, target: 45_000, cached: 5_000,
  startup: 10_000, folder: 5_000, filters: 25_000, full: 25_000 };
const browserScenario = options.uiScenario ?? "full";
let budget = (options.native ? stageBudget.native : 0) + (options.build ? stageBudget.build : 0) +
  (options.data ? stageBudget.data : 0) + (options.ui ? stageBudget[browserScenario] : 0);

async function runCachedTarget(fixtures, cached) {
  const { withApplication } = await import("./node-runtime.mjs");
  const { validateTarget } = await import("../validators/index.mjs");
  const { readSource } = await import("../validators/source.mjs");
  const { validateRecruiting } = await import("../validators/recruiting.mjs");
  report.selection.push("Matching validated archive cache. Running current downstream validators.");
  await withApplication(async (app) => {
    for (const fixture of fixtures) {
      const entry = cached[fixture.name];
      const scope = { ...entry.scope, scenario: "cached downstream check" };
      const timing = report.step(scope);
      const decoded = await timed(timing, "decode", () => decodeFixture(app, fixture));
      const context = { app, report, ...entry, scope, decoded };
      // The completed-season MRCT archive was validated against its own source during the full replay.
      if (fixture.roles.includes("midRecruiting")) {
        await timed(timing, "recruiting", () => validateRecruiting({ ...context, source: readSource(decoded) }));
      } else {
        await timed(timing, "validators", () => validateTarget(context, options.suite));
      }
    }
  });
  if (options.suite === "recruiting") {
    const { testRecruitingCaliberRollover } = await import("./recruitingCaliber.mjs");
    await testRecruitingCaliberRollover(report);
  }
}

async function runFullData(fixtures) {
  const { withApplication } = await import("./node-runtime.mjs");
  const { makeReplay, startYear } = await import("./replay.mjs");
  const { validateTimeline } = await import("../validators/index.mjs");
  const { reportRecruitingGaps } = await import("../validators/recruiting.mjs");
  const { testRecovery, testReplays } = await import("./recovery.mjs");
  const { testProtectedRecruitRatingBackfill } = await import("./recruitRatings.mjs");
  const { testRecruitingCaliberRollover } = await import("./recruitingCaliber.mjs");
  const { fingerprint, clearValidated, saveValidated } = await import("./cache.mjs");
  const key = values["no-cache"] ? null : await timed(report.timings, "fingerprint", fingerprint);
  report.selection.push("Fresh replay and archive scenarios");
  if (key) await clearValidated();
  const checkpoints = {};
  const prepared = new Map();
  await withApplication(async (app) => {
    const dynastyId = await app.createDynasty({ name: "Regression timeline", startYear });
    const checkpoint = makeReplay(app, report, fixtures, prepared);
    let before;
    let beforeSource;
    let lifecycleBaseline;
    for (const fixture of fixtures) {
      const { state, scope, source } = await checkpoint({ scenario: "timeline", fixture, dynastyId, before, beforeSource,
        validate: (context) => {
          context.lifecycleBaseline = lifecycleBaseline;
          return validateTimeline(context);
        },
      });
      if (fixture.roles.includes("seasonComplete")) lifecycleBaseline = { state, source };
      if (fixture.roles.includes("midRecruiting") || fixture.roles.includes("latest")) {
        checkpoints[fixture.name] = { state, scope };
      }
      before = state;
      beforeSource = source;
    }
    await testReplays(checkpoint, dynastyId, before);
    await testProtectedRecruitRatingBackfill(app, report, fixtures, prepared, dynastyId);
    await testRecruitingCaliberRollover(report);
  });
  await withApplication((app) => testRecovery(app, report, fixtures, prepared));
  reportRecruitingGaps(report);
  report.issue("skip", "STORE-03", {}, { reason: "Native blocked deletion and storage optimization outside this suite" });
  return async () => {
    if (!key || report.checks.some((entry) => entry.status !== "skip")) return;
    if (key === await fingerprint()) await timed(report.timings, "writeCache", () => saveValidated(key, checkpoints));
    else report.issue("blocked", "CACHE", {}, { reason: "Verification inputs changed while the fresh suite was running" });
  };
}

try {
  if (options.native) await timed(report.timings, "native", () =>
    execFileSync(process.execPath, ["--test", "--test-reporter=dot", "tests/*.test.js"], { stdio: "inherit", timeout: 120_000 }));
  if (options.build) await timed(report.timings, "build", () =>
    execFileSync(process.execPath, ["node_modules/vite/bin/vite.js", "build", "--logLevel", "warn"], { stdio: "inherit", timeout: 120_000 }));
  if (options.data || options.suite || options.ui) {
    const browserEntries = !options.ui || browserScenario === "startup" ? [] :
      [fixtureByRole("browserSeason"), ...(browserScenario === "full" ? [fixtureByRole("rollover")] : [])];
    let targetEntries = [];
    let cached;
    let key;
    let cache;
    let target;
    if (options.suite) {
      target = await import("./target.mjs");
      if (!options.fresh && !values["no-cache"]) {
        cache = await import("./cache.mjs");
        key = await timed(report.timings, "fingerprint", cache.fingerprint);
        const candidate = await timed(report.timings, "loadCache", () => cache.loadValidated(key));
        if (target.targetFixtures(options.suite, true).every(({ name }) => candidate?.[name]?.state && candidate[name].scope)) {
          cached = candidate;
        }
      }
      budget += cached ? stageBudget.cached : stageBudget.target;
      targetEntries = target.targetFixtures(options.suite, Boolean(cached));
    }
    const entries = options.data ? undefined : [...new Set([...targetEntries, ...browserEntries])];
    const fixtures = await timed(report.timings, "readAndHash", () => readFixtures(entries));
    report.fixtureCount = fixtures.length;
    const byName = new Map(fixtures.map((fixture) => [fixture.name, fixture]));
    const publishCache = options.data ? await timed(report.timings, "data", () => runFullData(fixtures)) : null;
    if (target) {
      const selected = targetEntries.map(({ name }) => byName.get(name));
      if (cached) {
        await timed(report.timings, "data", () => runCachedTarget(selected, cached));
        if (key !== await timed(report.timings, "confirmFingerprint", cache.fingerprint)) {
          report.issue("blocked", "CACHE", {}, { reason: "Verification inputs changed during the cached check" });
        }
      } else {
        const reason = options.fresh || values["no-cache"] ? "Fresh replay selected" : "No matching validated archive";
        report.selection.push(`${reason}. Running the targeted ${options.suite} replay.`);
        await timed(report.timings, "data", () => target.runFreshTarget(report, selected, options.suite));
      }
    }
    if (options.ui) {
      const ready = browserEntries.map(({ name }) => byName.get(name));
      if (["folder", "full"].includes(browserScenario)) {
        const { testFolder } = await import("./folder.mjs");
        await testFolder(report, ready[0]);
      }
      if (browserScenario !== "folder") {
        const { testBrowser } = await import("./browser.mjs");
        await timed(report.timings, "browser", () => testBrowser(report, ready, browserScenario));
      }
      if (browserScenario === "full") report.issue("skip", "NATIVE-01", {}, { reason: "Native Windows IPC and browser directory permissions not exercised" });
    }
    await publishCache?.();
  }
} catch (error) {
  report.issue(error.message.startsWith("Fixture ") || error.message.includes("Executable doesn't exist") ? "blocked" : "error",
    "RUN", {}, { message: error.message, stack: error.stack });
}
await report.save(budget);
