import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";

export const outputDir = resolve(process.env.DYNASTY_REPORTS ?? ".regression/reports");
const git = (args) => execFileSync("git", args, {
  encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 10_000,
}).trim();

export class Report {
  started = performance.now();
  checks = [];
  steps = [];
  observations = [];
  timings = {};

  constructor(mode, selection) {
    Object.assign(this, { mode, selection });
    try {
      this.revision = git(["rev-parse", "HEAD"]);
      this.dirty = Boolean(git(["status", "--porcelain"]));
    } catch {
      this.revision = "unavailable";
    }
  }

  check(id, scope, condition, details = {}) {
    const step = this.steps.at(-1);
    if (step) step.assertions += 1;
    if (!condition) this.issue("fail", id, scope, details);
  }

  equal(id, scope, actual, expected) {
    this.check(id, scope, isDeepStrictEqual(actual, expected), { actual, expected });
  }

  issue(status, id, scope, details) {
    this.checks.push({ status, id, scope, severity: status === "skip" ? "info" : "error", ...details });
  }

  note(id, scope, details) {
    this.observations.push({ id, scope, ...details });
  }

  step(scope) {
    if (process.env.DYNASTY_PROGRESS === "1") console.log(scope.scenario, scope.fixture ?? "");
    const step = { ...scope, assertions: 0, timings: {} };
    this.steps.push(step);
    return step.timings;
  }

  async save(budget) {
    const results = Object.fromEntries(["fail", "blocked", "error", "skip"]
      .map((status) => [status, this.checks.filter((entry) => entry.status === status).length]));
    const assertions = this.steps.reduce((sum, step) => sum + step.assertions, 0);
    const status = results.error ? "error" : results.fail ? "fail" : results.blocked ? "blocked" : "pass";
    const elapsedMs = Math.round(performance.now() - this.started);
    const stem = join(outputDir, this.mode);
    const data = {
      version: 1, mode: this.mode, selection: this.selection, revision: this.revision, dirty: this.dirty,
      runtime: process.version, browser: this.browser, platform: process.platform, fixtureCount: this.fixtureCount ?? 0,
      status, assertions, results, elapsedMs, budgetMs: budget,
      timings: this.timings, steps: this.steps, findings: this.checks, observations: this.observations,
    };
    const duration = (ms) => `${(ms / 1000).toFixed(2)}s`;
    const summary = `${status.toUpperCase()} ${this.mode} (${duration(elapsedMs)}) | ${assertions} assertions, ${results.fail} failed, ${results.blocked} blocked, ${results.error} errors, ${results.skip} gaps`;
    const exceeded = elapsedMs > budget ? `Performance budget exceeded (${duration(budget)})` : "";
    const findings = this.checks.slice(0, 50).map((item) => `- \`${item.id}\` ${JSON.stringify(item)}`);
    const md = [
      "# Dynasty regression validation", "", summary, exceeded, "", `Revision ${this.revision}${this.dirty ? " (dirty)" : ""}`,
      "", ...this.selection.map((reason) => "- " + reason), "", "## Checkpoints", "",
      ...this.steps.map(({ timings, assertions, ...scope }) =>
        `- ${scope.scenario} ${scope.fixture ?? ""}, ${assertions} assertions, ${Object.entries(timings).map(([key, value]) => key + " " + duration(value)).join(", ")}`),
      "", "## Observations", "", ...this.observations.map((item) => `- \`${item.id}\` ${JSON.stringify(item)}`),
      "", "## Findings and coverage gaps", "", ...findings,
      ...(this.checks.length > 50 ? ["- See JSON for remaining findings."] : []), "",
    ].join("\n");
    await mkdir(outputDir, { recursive: true });
    await Promise.all([writeFile(stem + ".md", md), writeFile(stem + ".json", JSON.stringify(data, null, 2) + "\n")]);
    console.log(summary, `| ${this.revision ?? "unknown"}${this.dirty ? " dirty" : ""}, ${data.fixtureCount} fixtures`);
    for (const reason of this.selection) console.log("  " + reason);
    if (exceeded) console.warn(exceeded);
    for (const issue of this.checks.filter((item) => item.status !== "skip").slice(0, 6)) console.error(JSON.stringify(issue));
    console.log("Reports:", stem + ".{md,json}");
    if (status !== "pass") process.exitCode = 1;
    return status;
  }
}

export async function timed(timings, key, action) {
  const start = performance.now();
  try {
    return await action();
  } finally {
    timings[key] = Math.round(performance.now() - start);
  }
}
