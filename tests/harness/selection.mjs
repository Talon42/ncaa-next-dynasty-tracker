import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "@babel/parser";

const git = (args, cwd) => execFileSync("git", args, {
  cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 4 * 1024 * 1024, timeout: 10_000,
});

export const targetedSuites = ["teams", "games", "players", "coaches", "recruiting", "awards"];
const sharedImporter = "src/import/csvImport.js";
const recruitingDataPaths = new Set(["prlu.js", "recruitRatings.js", "recruitTendency.js",
  "recruitRatingMeans.js", "recruiting.js"].map((name) => "src/domain/recruiting/" + name));

function recruitingImporterOnly(cwd, baseSha) {
  try {
    const workingFile = join(cwd, sharedImporter);
    if (!lstatSync(workingFile).isFile()) return false;
    const sources = [git(["show", baseSha + ":" + sharedImporter], cwd),
      git(["show", "HEAD:" + sharedImporter], cwd), git(["show", ":" + sharedImporter], cwd),
      readFileSync(workingFile, "utf8")];
    const versions = new Set(sources.map((text) => text.replaceAll("\r\n", "\n")));
    if (versions.size < 2) return false;
    const outsideRecruiting = new Set();
    for (const source of versions) {
      const { program } = parse(source, { sourceType: "module" });
      const routine = program.body.find((node) =>
        node.type === "FunctionDeclaration" && node.id?.name === "importOffseasonRecruiting");
      if (!routine) return false;
      // Only the implementation of the known recruiting routine may differ.
      // Imports, its signature, dispatch, and neighboring routines stay in scope for the full gate.
      outsideRecruiting.add(source.slice(0, routine.body.start + 1) + source.slice(routine.body.end - 1));
    }
    return outsideRecruiting.size === 1;
  } catch {
    return false;
  }
}

export function affectedScope(base, cwd = process.cwd()) {
  const ref = base ?? process.env.DYNASTY_TEST_BASE ?? git(["rev-parse", "--abbrev-ref", "@{upstream}"], cwd).trim();
  const baseSha = git(["merge-base", "HEAD", ref], cwd).trim();
  // Keep both rename paths and staged changes even when a later layer reverses them.
  const diffPaths = ["diff", "--name-only", "--no-renames", "-z"];
  const committed = git([...diffPaths, baseSha, "HEAD", "--"], cwd);
  const staged = git([...diffPaths, "--cached", "HEAD", "--"], cwd);
  const tracked = git([...diffPaths, "--"], cwd);
  const untracked = git(["ls-files", "--others", "--exclude-standard", "-z"], cwd);
  const paths = [...new Set([committed, staged, tracked, untracked]
    .flatMap((value) => value.split("\0")).filter(Boolean))].sort();
  return { baseRef: ref, baseSha, paths,
    recruitingImporterOnly: paths.includes(sharedImporter) && recruitingImporterOnly(cwd, baseSha) };
}

export function affectedPaths(base) {
  return affectedScope(base).paths;
}

const isDocs = (path) => /(^|\/)[^/]+\.(md|txt)$/i.test(path);
const suiteForPath = (path) => {
  if (path.startsWith("src/features/teams/")) return "teams";
  if (path.startsWith("src/features/games/") || path.startsWith("src/features/standings/") ||
      path.startsWith("src/features/postseason/") || path.startsWith("src/features/rankings/")) return "games";
  if (path.startsWith("src/features/players/")) return "players";
  if (path.startsWith("src/features/coaches/")) return "coaches";
  if (path.startsWith("src/features/recruiting/")) return "recruiting";
  if (path.startsWith("src/features/awards/")) return "awards";
  return null;
};

const isCss = (path) => path.endsWith(".css");
const isPresentation = (path) => path.startsWith("src/components/");
const isShell = (path) => path.startsWith("src/app/");
const isBrowserTest = (path) => path === "tests/harness/browser.mjs";
const isSelectionOrReport = (path) => path === "tests/harness/selection.mjs" ||
  path === "tests/harness/report.mjs" || path === "tests/regression-harness.test.js";
const isDataTest = (path) => path.startsWith("tests/harness/") &&
  !isBrowserTest(path) && !isSelectionOrReport(path) && path !== "tests/harness/cache.mjs";
const isFeature = (path) => Boolean(suiteForPath(path));

export function chooseAffected(paths, { recruitingImporterOnly = false } = {}) {
  if (!paths) return { native: true, data: true, ui: true, reason: "Unable to resolve Git change scope" };
  if (!paths.length) return { native: true, reason: "No changed paths" };

  const suites = new Set(paths.map(suiteForPath).filter(Boolean));
  const recruitingData = (path) => recruitingDataPaths.has(path) ||
    (path === sharedImporter && recruitingImporterOnly);
  const docsOnly = paths.every(isDocs);
  const cssOnlyWithDocs = paths.every((path) => isDocs(path) || isCss(path));
  const featuresAndPresentation = paths.every((path) => isFeature(path) || isPresentation(path) || isCss(path) || isDocs(path));
  const presentationAndDocs = paths.every((path) => isPresentation(path) || isCss(path) || isDocs(path));
  const shellAndDocs = paths.every((path) => isShell(path) || isCss(path) || isDocs(path));
  const shellAndPresentation = paths.some(isShell) && paths.some(isPresentation) &&
    paths.every((path) => isShell(path) || isPresentation(path) || isCss(path) || isDocs(path));
  const testsAndDocs = paths.every((path) => path.startsWith("tests/") || isDocs(path));
  const known = paths.every((path) => isDocs(path) || isCss(path) || isFeature(path) || isPresentation(path) ||
    isShell(path) || path.startsWith("tests/") || path.startsWith("src/domain/") || path.startsWith("src/import/") ||
    path.startsWith("src/database/") || path.startsWith("src/dynasty/") || path.startsWith("src/services/") ||
    path.startsWith("src/utils/"));

  if (docsOnly) return { native: true, reason: "Documentation-only changes" };
  if (cssOnlyWithDocs) return { build: true, reason: "Cosmetic stylesheet changes" };
  if (paths.some(recruitingData) && paths.every((path) => recruitingData(path) || suiteForPath(path) === "recruiting" ||
      path === "tests/recruiting.test.js" || isCss(path) || isDocs(path))) {
    return { native: true, suite: "recruiting", fresh: true,
      build: paths.some((path) => path.endsWith(".jsx") || isCss(path)),
      reason: "Targeted recruiting data changes" };
  }
  if (suites.size && featuresAndPresentation) {
    const hasPresentation = paths.some(isPresentation);
    return { native: true, suite: suites.size === 1 ? [...suites][0] : "all",
      ...(hasPresentation ? { ui: true, uiScenario: "filters" } : {}),
      build: paths.some((path) => path.endsWith(".jsx") || isCss(path)) || hasPresentation,
      reason: suites.size > 1 ? "Multiple feature domains changed" : `Affected ${[...suites][0]} feature${hasPresentation ? " and shared component" : ""}` };
  }
  if (shellAndPresentation) return { native: true, ui: true, build: true, uiScenario: "full",
    reason: "Application shell and shared component changes" };
  if (presentationAndDocs) return { native: true, ui: true, build: true, uiScenario: "filters",
    reason: "Shared presentation component changes" };
  if (shellAndDocs) return { native: true, ui: true, build: true, uiScenario: "startup",
    reason: "Application shell or navigation changes" };
  if (testsAndDocs) {
    if (paths.every((path) => isDocs(path) || path === "tests/harness/folder.mjs")) return { native: true, ui: true, uiScenario: "folder", reason: "Desktop folder-reader test changes" };
    if (paths.every((path) => isDocs(path) || isBrowserTest(path)) ||
        (paths.some(isBrowserTest) && paths.every((path) => isDocs(path) || isBrowserTest(path) || isSelectionOrReport(path)))) {
      return { native: true, ui: true, uiScenario: "filters", reason: "Browser interaction or reporting test changes" };
    }
    if (paths.every((path) => isDocs(path) || isSelectionOrReport(path))) return { native: true, reason: "Test selection or reporting changes" };
    if (paths.every((path) => isDocs(path) || path === "tests/harness/cache.mjs")) return { native: true, data: true, reason: "Validated archive cache changes" };
    if (paths.every((path) => isDocs(path) || isDataTest(path))) return { native: true, data: true, reason: "Data replay or validator changes" };
  }
  if (known && paths.some((path) => path.startsWith("src/import/") || path.startsWith("src/database/") ||
      path.startsWith("src/domain/") || path.startsWith("src/dynasty/") || path.startsWith("src/services/") ||
      path.startsWith("src/utils/"))) {
    return { native: true, data: true, ui: true, reason: "Importer, persistence, shared rules, or lifecycle changes" };
  }
  return { native: true, data: true, ui: true, reason: "Unknown or high-risk changes" };
}
