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
  options = chooseAffected(scope?.paths ?? null);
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
const stageBudget = { native: 5_000, build: 10_000, data: 70_000,
  startup: 10_000, folder: 5_000, filters: 25_000, full: 25_000 };
const budget = mode === "affected"
  ? (stageBudget.native + (options.build ? stageBudget.build : 0) + (options.data ? stageBudget.data : 0) +
    (options.ui ? stageBudget[options.uiScenario ?? "full"] : 0))
  : ({ all: stageBudget.native + stageBudget.data + stageBudget.full,
    ui: stageBudget[options.uiScenario ?? "full"], dynasty: values.suite ? 5_000 : stageBudget.data }[mode]);

async function runData(fixtures) {
  const { withApplication } = await import("./node-runtime.mjs");
  const { makeReplay, startYear } = await import("./replay.mjs");
  const { validateTarget, validateTimeline } = await import("../validators/index.mjs");
  const { testRecovery, testReplays } = await import("./recovery.mjs");
  const { testProtectedRecruitRatingBackfill } = await import("./recruitRatings.mjs");
  const { fingerprint, loadValidated, clearValidated, saveValidated } = await import("./cache.mjs");
  const key = await timed(report.timings, "fingerprint", fingerprint);
  const cached = options.suite && !values["no-cache"]
    ? await timed(report.timings, "loadCache", () => loadValidated(key)) : null;

  if (cached) {
    report.selection.push("Cache hit with matching source, fixture, runtime and validator fingerprint");
    const fixtureInputs = new Map(fixtures.map((fixture) => [fixture.name, fixture]));
    await withApplication(async (app) => {
      const roles = options.suite === "recruiting" || options.suite === "all"
        ? ["midRecruiting", "latest"] : ["latest"];
      for (const role of roles) {
        const fixtureRef = fixtureByRole(role);
        const fixture = fixtureInputs.get(fixtureRef.name);
        const entry = cached[fixtureRef.name];
        if (!fixture || !entry) throw new Error(`Validated cache is missing checkpoint ${fixtureRef.name}`);
        const scope = { ...entry.scope, scenario: "cached downstream check" };
        const timing = report.step(scope);
        const decoded = await timed(timing, "decode", () => decodeFixture(app, fixture));
        // The mid-recruiting cache only supplies the offseason board. Its archived regular season
        // was already verified against the completed-season source in the fresh replay.
        if (fixture.roles.includes("midRecruiting")) {
          const { readSource } = await import("../validators/source.mjs");
          const { validateRecruiting } = await import("../validators/recruiting.mjs");
          await timed(timing, "recruiting", () =>
            validateRecruiting({ app, report, ...entry, scope, decoded, source: readSource(decoded) }));
        } else {
          await timed(timing, "validators", () => validateTarget({ app, report, ...entry, scope, decoded }, options.suite));
        }
      }
    });
    return;
  }

  report.selection.push(options.suite ? "No usable cache. Running the complete fresh data suite." : "Fresh replay and archive scenarios");
  await clearValidated();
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
  });
  await withApplication((app) => testRecovery(app, report, fixtures, prepared));
  for (const [id, reason] of [
    ["RECR-03", "No final class ranking results in supplied saves"],
    ["RECR-04", "Transfer source links verified, but recruit-to-roster identity linkage is not asserted"],
    ["STORE-03", "Native blocked deletion and storage optimization outside this suite"],
  ]) report.issue("skip", id, {}, { reason });
  return async () => {
    if (report.checks.some((entry) => entry.status !== "skip") || values["no-cache"]) return;
    if (key === await fingerprint()) await timed(report.timings, "writeCache", () => saveValidated(key, checkpoints));
    else report.issue("blocked", "CACHE", {}, { reason: "Verification inputs changed while the fresh suite was running" });
  };
}

try {
  if (options.native) await timed(report.timings, "native", () =>
    execFileSync(process.execPath, ["--test", "tests/*.test.js"], { stdio: "inherit", timeout: 120_000 }));
  if (options.build) await timed(report.timings, "build", () =>
    execFileSync(process.execPath, ["node_modules/vite/bin/vite.js", "build"], { stdio: "inherit", timeout: 120_000 }));
  if (options.data || options.suite || options.ui) {
    const browserScenario = options.uiScenario ?? "full";
    const entries = options.data || options.suite ? undefined : browserScenario === "startup" ? []
      : browserScenario === "filters" ? [fixtureByRole("browserSeason")]
        : browserScenario === "folder" ? [fixtureByRole("browserSeason")]
        : [fixtureByRole("browserSeason"), fixtureByRole("rollover")];
    const fixtures = await timed(report.timings, "readAndHash", () => readFixtures(entries));
    report.fixtureCount = fixtures.length;
    const publishCache = options.data || options.suite ? await timed(report.timings, "data", () => runData(fixtures)) : null;
    if (options.ui) {
      const { testFolder } = await import("./folder.mjs");
      const browserSeason = fixtureByRole("browserSeason");
      const folderFixture = fixtures.find(({ name }) => name === browserSeason.name);
      if (["folder", "full"].includes(browserScenario)) {
        if (!folderFixture) throw new Error(`Browser fixture role ${browserSeason.name} was not loaded for ${browserScenario}`);
        await testFolder(report, folderFixture);
      }
      if (browserScenario !== "folder") {
        const { testBrowser } = await import("./browser.mjs");
        const ready = browserScenario === "full" ? [browserSeason, fixtureByRole("rollover")]
          .map((entry) => fixtures.find((fixture) => fixture.name === entry.name)) : fixtures;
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
