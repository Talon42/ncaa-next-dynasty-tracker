import { execFileSync } from "node:child_process";

const git = (args, cwd) => execFileSync("git", args, {
  cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 4 * 1024 * 1024,
}).trim();

export const targetedSuites = ["teams", "games", "players", "coaches", "recruiting", "awards"];

export function affectedScope(base, cwd = process.cwd()) {
  const ref = base ?? process.env.DYNASTY_TEST_BASE ?? git(["rev-parse", "--abbrev-ref", "@{upstream}"], cwd);
  const baseSha = git(["merge-base", "HEAD", ref], cwd);
  const committed = git(["diff", "--name-only", "-z", baseSha, "HEAD", "--"], cwd);
  // Comparing the resolved task base to the working tree includes staged and unstaged tracked edits.
  const tracked = git(["diff", "--name-only", "--find-renames", "-z", baseSha, "--"], cwd);
  const untracked = git(["ls-files", "--others", "--exclude-standard", "-z"], cwd);
  const paths = [...new Set([committed, tracked, untracked]
    .flatMap((value) => value.split("\0")).filter(Boolean))].sort();
  return { baseRef: ref, baseSha, paths };
}

export function affectedPaths(base) {
  return affectedScope(base).paths;
}

const isDocs = (path) => /(^|\/)[^/]+\.(md|txt)$/i.test(path);
const suiteForPath = (path) => {
  if (path.startsWith("src/features/teams/")) return "teams";
  if (path.startsWith("src/features/games/") || path.startsWith("src/features/standings/") ||
      path.startsWith("src/features/postseason/")) return "games";
  if (path.startsWith("src/features/players/")) return "players";
  if (path.startsWith("src/features/coaches/")) return "coaches";
  if (path.startsWith("src/features/recruiting/")) return "recruiting";
  if (path.startsWith("src/features/awards/")) return "awards";
  return null;
};

export function chooseAffected(paths) {
  if (!paths) return { native: true, data: true, ui: true, reason: "Unable to resolve Git change scope" };
  if (!paths.length || paths.every(isDocs)) {
    return { native: true, reason: paths.length ? "Documentation only" : "No changed paths" };
  }
  if (paths.every((path) => path.endsWith(".css"))) {
    return { native: true, build: true, reason: "Stylesheet-only changes" };
  }

  const suites = new Set(paths.map(suiteForPath));
  const featureOnly = paths.every((path) => suiteForPath(path));
  const needsUI = paths.some((path) => path.startsWith("src/app/") || path.startsWith("src/styles/") ||
    (path.endsWith(".jsx") && !suiteForPath(path)));
  const featureBuild = featureOnly && paths.some((path) => path.endsWith(".jsx"));
  if (featureOnly && suites.size === 1) {
    return { native: true, suite: [...suites][0], ui: needsUI, build: featureBuild,
      reason: `Affected ${[...suites][0]} feature${needsUI ? " and browser UI" : ""}` };
  }
  if (featureOnly) {
    return { native: true, suite: "all", ui: needsUI, build: featureBuild, reason: "Multiple feature domains changed" };
  }
  return { native: true, data: true, ui: true, reason: "Shared, persistence, test, or unclassified changes" };
}
