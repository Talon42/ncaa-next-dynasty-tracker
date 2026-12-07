import { execFileSync } from "node:child_process";

const git = (args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();

export const targetedSuites = ["teams", "games", "players", "coaches", "recruiting", "awards"];

export function affectedPaths(base) {
  const ref = base ?? git(["rev-parse", "--abbrev-ref", "@{upstream}"]);
  const ancestor = git(["merge-base", "HEAD", ref]);
  const changed = git(["diff", "--name-only", "--no-renames", "-z", ancestor, "--"]);
  const added = git(["ls-files", "--others", "--exclude-standard", "-z"]);
  return [...new Set([...changed.split("\0"), ...added.split("\0")].filter(Boolean))];
}

export function chooseAffected(paths) {
  if (!paths) return { native: true, data: true, ui: true, reason: "Unable to resolve Git change scope" };
  if (!paths.length || paths.every((path) => /(^|\/)[^/]+\.md$/i.test(path))) {
    return { native: true, reason: paths.length ? "Documentation only" : "No changed paths" };
  }
  if (paths.every((path) => path.endsWith(".css"))) {
    return { native: true, build: true, reason: "Stylesheet-only changes" };
  }
  if (paths.every((path) => path === "src/features/standings/conferenceRecords.js")) {
    return { native: true, suite: "games", reason: "Downstream standings calculation" };
  }
  if (paths.every((path) => path.startsWith("src/features/") || path.startsWith("src/app/"))) {
    return { native: true, ui: true, suite: "all", reason: "Data-facing renderer changes" };
  }
  return { native: true, data: true, ui: true, reason: "Shared, persistence, test, or unclassified changes" };
}
