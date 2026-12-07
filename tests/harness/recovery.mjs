import { makeReplay, snapshot, startYear } from "./replay.mjs";
import { decodeFixture, fixtureByRole, importFixture, sha256 } from "./fixtures.mjs";
import { timed } from "./report.mjs";
import { validateLatest } from "../validators/players.mjs";
import { statColumns } from "../validators/players.mjs";
import { compareRows, integer, readSource, rosterPlayer } from "../validators/source.mjs";

function archiveHash(state, ignored = []) {
  return Object.fromEntries(Object.entries(state).filter(([table]) => !ignored.includes(table))
    .map(([table, rows]) => [table, sha256(JSON.stringify(rows))]));
}

export async function testReplays(checkpoint, dynastyId, state) {
  for (const [scenario, role] of [["same completed save", "latest"], ["stale first-season save", "staleSave"]]) {
    const run = await checkpoint({ scenario, fixture: fixtureByRole(role), dynastyId });
    const { report, scope, state: next } = run;
    report.equal("ARC-01", scope, archiveHash(next, ["dynasties"]), archiveHash(state, ["dynasties"]));
    const metadata = (rows) => rows.map(({ dynastyPhase, ...rest }) => rest);
    report.equal("ARC-01", { ...scope, table: "dynasties" }, metadata(next.dynasties), metadata(state.dynasties));
    state = next;
  }
}

export async function testRecovery(app, report, fixtures, prepared) {
  const dynastyId = await app.createDynasty({ name: "Incomplete archive", startYear });
  const checkpoint = makeReplay(app, report, fixtures, prepared);
  const first = await checkpoint({ scenario: "archive setup", fixture: fixtureByRole("archiveSetup"), dynastyId });
  let previousCheckpoint;
  for (const [scenario, role, historical, before] of [
    ["incomplete rollover", "rollover", false, first],
    ["historical completion", "historicalRepair", true, null],
  ]) {
    const previous = before?.state ?? previousCheckpoint;
    const fixture = fixtureByRole(role);
    if (historical) await validateRevisionConflict(app, report, fixture, prepared?.get(fixture.name), dynastyId, previous);
    const cancelled = await checkpoint({ scenario: scenario + " cancel", fixture, dynastyId, confirm: () => false });
    report.equal("ARC-02", cancelled.scope, [cancelled.result.cancelled, cancelled.previews[0]?.historical], [true, historical]);
    report.equal("ARC-02", cancelled.scope, archiveHash(cancelled.state), archiveHash(previous));
    const approved = await checkpoint({ scenario: scenario + " accept", fixture, dynastyId });
    previousCheckpoint = approved.state;
    const dynasty = approved.state.dynasties.find((row) => row.id === dynastyId);
    report.equal("ARC-02", approved.scope, dynasty.currentYear, 2027);
    // The historical fixture is week 17, not a completed title game, so it must remain partial.
    report.equal("ARC-02", approved.scope, dynasty.seasonCoverage?.[2026]?.status ?? null, "partial");
    if (!historical) {
      report.check("PSTAT-03", approved.scope, approved.previews[0]?.retainedYears?.includes(2026),
        { expected: "recover retained data for 2026", actual: approved.previews[0] });
      const prior = new Map(previous.playerSeasonStats.map((row) => [row.pgid, row]));
      const recovered = approved.state.playerSeasonStats.filter((row) => row.seasonYear === 2026);
      for (const row of recovered) {
        if (prior.has(row.pgid)) report.equal("PSTAT-03", { ...approved.scope, table: "playerSeasonStats", entity: row.pgid },
          row.playerUid, prior.get(row.pgid).playerUid);
      }
      validateRecoveredStats(approved, previous);
    } else {
      const hash2027 = (state) => archiveHash(Object.fromEntries(Object.entries(state)
        .filter(([table]) => !table.startsWith("latest"))
        .map(([table, rows]) => [table, rows.filter((row) => row.seasonYear === 2027)])));
      report.equal("ARC-02", approved.scope, hash2027(approved.state), hash2027(previous));
    }
  }
  await validateFaults(app, report, dynastyId, previousCheckpoint);
  await validateBackup(app, report, dynastyId);
}

function validateRecoveredStats(context, before) {
  const source = readSource(context.decoded);
  const previousYearIndex = context.decoded.progress.seasonIndex - 1;
  const stats = new Map();
  for (const [table, columns] of Object.entries(statColumns)) {
    for (const row of source[table] ?? []) {
      if (integer(row.SEYR) !== previousYearIndex || !rosterPlayer(row)) continue;
      const total = stats.get(row.PGID) ?? {};
      for (const [field, column] of Object.entries(columns)) {
        const name = Object.keys(row).find((key) => key.toLowerCase() === column.toLowerCase());
        const value = integer(row[name]);
        if (value != null) total[field] = (total[field] ?? 0) + value;
      }
      stats.set(row.PGID, total);
    }
  }
  const priorRows = before.playerSeasonStats.filter((row) => row.dynastyId === context.scope.dynastyId &&
    row.seasonYear === context.scope.year - 1);
  const expected = priorRows.map((row) => ({ pgid: row.pgid, playerUid: row.playerUid, ...(stats.get(row.pgid) ?? {}) }));
  const actual = context.state.playerSeasonStats.filter((row) => row.dynastyId === context.scope.dynastyId &&
    row.seasonYear === context.scope.year - 1);
  const recoveryContext = { report: context.report, scope: { ...context.scope, year: context.scope.year - 1 } };
  compareRows(recoveryContext, "PSTAT-03", "recovered player stats", actual, expected, (row) => row.pgid,
    (row) => [row.playerUid, ...Object.values(statColumns).flatMap((columns) => Object.keys(columns)).map((field) => row[field] ?? null)]);
}

async function validateRevisionConflict(app, report, fixture, decoded, dynastyId, before) {
  const scope = { scenario: "archive revision changed during confirmation", fixture: fixture.name,
    sha256: fixture.sha256, year: 2026, week: 24, dynastyId };
  const ms = report.step(scope);
  await timed(ms, "conflict", async () => {
    const oldRevision = before.dynasties.find((row) => row.id === dynastyId).archiveRevision;
    let error;
    try {
      await importFixture(app, dynastyId, decoded ?? decodeFixture(app, fixture), async () => {
        await app.db.dynasties.update(dynastyId, { archiveRevision: "test-concurrent-change" });
        return true;
      });
    } catch (caught) {
      error = caught.message;
    }
    const after = await snapshot(app.db);
    report.check("ARC-03", scope, error?.includes("archive changed"), { expected: "archive changed", actual: error });
    report.equal("ARC-03", scope, archiveHash(after, ["dynasties"]), archiveHash(before, ["dynasties"]));
    report.equal("ARC-03", scope, after.dynasties.find((row) => row.id === dynastyId).archiveRevision, "test-concurrent-change");
    await app.db.dynasties.update(dynastyId, { archiveRevision: oldRevision });
  });
}

async function validateFaults(app, report, dynastyId, before) {
  const scope = { scenario: "corrupt input and scoped deletion", dynastyId };
  const ms = report.step(scope);
  await timed(ms, "faults", async () => {
    let rejected = false;
    try {
      app.dynastySaveBytesToCsvFiles({ saveBytes: new Uint8Array(32), layout: app.layout });
    } catch {
      rejected = true;
    }
    report.check("ARC-03", scope, rejected, { expected: "invalid save rejected" });
    report.equal("ARC-03", scope, archiveHash(await snapshot(app.db)), archiveHash(before));
    const another = await app.createDynasty({ name: "Scoped delete", startYear });
    const sample = before.games.find((row) => row.dynastyId === dynastyId);
    await app.db.games.put({ ...sample, dynastyId: another });
    const deleted = await app.deleteDynasty(another);
    const isolated = await snapshot(app.db);
    report.check("ARC-04", scope, !deleted?.clearedAll && !isolated.dynasties.some((r) => r.id === another), {
      expected: "delete only the disposable secondary dynasty", actual: deleted,
    });
    report.equal("ARC-04", scope, archiveHash(isolated, ["settings"]), archiveHash(before, ["settings"]));
    await app.db.settings.put({ key: "activeDynastyId", value: dynastyId });
  });
}

async function validateBackup(app, report, dynastyId) {
  const scope = { scenario: "portable backup and restore", dynastyId };
  const ms = report.step(scope);
  await timed(ms, "backup", async () => {
    const key = app.dynastySourceKey(dynastyId);
    await app.db.settings.put({ key, value: { type: "desktop", token: "test-only" } });
    const backup = await app.exportDatabase();
    report.equal("STORE-01", scope, [backup.format, backup.version], ["dynasty-tracker-backup", 1]);
    report.equal("STORE-01", scope, backup.tables.settings.some((row) => row.key === key), false);
    report.equal("STORE-01", scope, app.validateBackupPayload({ ...backup, version: 987 }).ok, false);
    const bad = { ...backup, tables: { ...backup.tables, dynasties: backup.tables.dynasties.map((r) => ({ ...r, name: "conflict" })) } };
    report.equal("STORE-01", scope, (await app.getImportPreview(bad)).idConflicts.length, 1);
    const marker = backup.tables.dynasties[0].archiveRevision;
    // Production restore into an empty database is also the clean-install workflow.
    await app.db.delete();
    await app.db.open();
    await app.importDatabase(backup);
    const restored = await snapshot(app.db);
    report.equal("STORE-01", scope, archiveHash(restored, ["settings", "dynasties"]), archiveHash(backup.tables, ["settings", "dynasties"]));
    report.check("STORE-01", scope, restored.dynasties[0].archiveRevision !== marker && !restored.settings.some((row) => row.key === key),
      { expected: "new archive revision and no local source token" });
    report.equal("STORE-01", scope, restored.settings.find((row) => row.key === "activeDynastyId")?.value, dynastyId);
    validateLatest({ report, scope, state: restored });
  });
}
