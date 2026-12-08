import { makeReplay, snapshot, startYear } from "./replay.mjs";
import { decodeFixture, fixtureByRole, importFixture, sha256 } from "./fixtures.mjs";
import { timed } from "./report.mjs";
import { activeRosterRows, validateLatest } from "../validators/players.mjs";
import { statColumns } from "../validators/players.mjs";
import { integer, readSource, rosterPlayer } from "../validators/source.mjs";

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
    report.equal("ARC-02", cancelled.scope, archiveHash(cancelled.state, ["dynasties"]), archiveHash(previous, ["dynasties"]));
    report.equal("ARC-02", { ...cancelled.scope, table: "dynasties" }, cancelled.state.dynasties, previous.dynasties);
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
      validateRecoveredStats(approved, previous, prepared);
      const historyHash = (state) => archiveHash(Object.fromEntries(Object.entries(state)
        .filter(([table]) => !table.startsWith("latest"))
        .map(([table, rows]) => [table, rows.filter((row) => row.seasonYear === 2026)])));
      const repeated = await checkpoint({ scenario: "incomplete rollover repeat", fixture, dynastyId });
      report.equal("PSTAT-03", repeated.scope, historyHash(repeated.state), historyHash(approved.state));
      // A replay intentionally advances dynasty import metadata. The next cancel check starts here.
      previousCheckpoint = repeated.state;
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

function validateRecoveredStats(context, before, prepared) {
  const { report } = context;
  const source = readSource(context.decoded);
  const completedSource = readSource(prepared.get(fixtureByRole("seasonComplete").name));
  const previousYearIndex = context.decoded.progress.seasonIndex - 1;
  const totalsByPgid = (tables) => {
    const totals = new Map();
    for (const [table, columns] of Object.entries(statColumns)) {
      for (const row of tables[table] ?? []) {
        if (integer(row.SEYR) !== previousYearIndex || !rosterPlayer(row)) continue;
        const total = totals.get(String(row.PGID)) ?? {};
        for (const [field, column] of Object.entries(columns)) {
          const name = Object.keys(row).find((key) => key.toLowerCase() === column.toLowerCase());
          const value = integer(row[name]);
          if (value != null) total[field] = (total[field] ?? 0) + value;
        }
        totals.set(String(row.PGID), total);
      }
    }
    return totals;
  };
  const stats = totalsByPgid(source);
  const completedStats = totalsByPgid(completedSource);
  const priorRows = before.playerSeasonStats.filter((row) => row.dynastyId === context.scope.dynastyId &&
    row.seasonYear === context.scope.year - 1);
  const actualByPgid = new Map(context.state.playerSeasonStats.filter((row) =>
    row.dynastyId === context.scope.dynastyId && row.seasonYear === context.scope.year - 1).map((row) => [String(row.pgid), row]));
  const identityByUid = new Map(before.playerIdentities.filter((row) => row.dynastyId === context.scope.dynastyId)
    .map((row) => [row.playerUid, row]));
  const sourceRowsByPgid = (rows) => Map.groupBy(activeRosterRows(rows ?? []), (row) => String(row.PGID));
  const completedByPgid = sourceRowsByPgid(completedSource.PLAY);
  const rolloverByPgid = sourceRowsByPgid(source.PLAY);
  const bioKey = (row) => [row?.FirstName ?? row?.firstName, row?.LastName ?? row?.lastName,
    row?.RCHD ?? row?.hometown].map((value) => String(value ?? "").trim().toLowerCase()).join("|");
  const sourceBioCounts = (rows) => {
    const counts = new Map();
    for (const row of activeRosterRows(rows ?? [])) counts.set(bioKey(row), (counts.get(bioKey(row)) ?? 0) + 1);
    return counts;
  };
  const completedBioCounts = sourceBioCounts(completedSource.PLAY);
  const rolloverBioCounts = sourceBioCounts(source.PLAY);
  const identityBioCounts = new Map();
  for (const identity of identityByUid.values()) identityBioCounts.set(bioKey(identity), (identityBioCounts.get(bioKey(identity)) ?? 0) + 1);
  const matchesIdentity = (row, identity) => row && identity &&
    String(row.FirstName ?? "").trim().toLowerCase() === String(identity.firstName ?? "").trim().toLowerCase() &&
    String(row.LastName ?? "").trim().toLowerCase() === String(identity.lastName ?? "").trim().toLowerCase() &&
    String(row.RCHD ?? "").trim().toLowerCase() === String(identity.hometown ?? "").trim().toLowerCase();
  let verifiedOwners = 0;
  let ambiguousOwners = 0;
  let sourceUnavailable = 0;
  let confirmedFields = 0;
  let ambiguousFields = 0;
  const statFields = Object.values(statColumns).flatMap((columns) => Object.keys(columns));
  report.equal("PSTAT-03", { ...context.scope, table: "playerSeasonStats", field: "retained archive membership" },
    actualByPgid.size, priorRows.length);
  const recoveryContext = { report: context.report, scope: { ...context.scope, year: context.scope.year - 1 } };
  for (const archived of priorRows) {
    const pgid = String(archived.pgid);
    const found = actualByPgid.get(pgid);
    const identity = identityByUid.get(archived.playerUid);
    const ownerRows = [completedByPgid.get(pgid), rolloverByPgid.get(pgid)];
    const evidenceCounts = [completedBioCounts, rolloverBioCounts];
    const ownerVerified = ownerRows.every((rows, index) => rows?.length === 1 &&
      matchesIdentity(rows[0], identity) && evidenceCounts[index].get(bioKey(rows[0])) === 1) &&
      identityBioCounts.get(bioKey(identity)) === 1 &&
      found?.playerUid === archived.playerUid;
    const values = stats.get(pgid);
    const completedValues = completedStats.get(pgid);
    if (ownerVerified) verifiedOwners++;
    else if (values && Object.values(values).some((value) => value != null)) ambiguousOwners++;
    else sourceUnavailable++;

    report.equal("PSTAT-03", { ...recoveryContext.scope, table: "playerSeasonStats", entity: pgid, field: "retained UID" },
      found?.playerUid ?? null, archived.playerUid);
    for (const field of statFields) {
      const sourceValue = values?.[field];
      const completedValue = completedValues?.[field];
      if (sourceValue == null) {
        report.equal("PSTAT-03", { ...recoveryContext.scope, table: "playerSeasonStats", entity: pgid, field },
          found?.[field] ?? null, archived[field] ?? null);
      } else if (ownerVerified && completedValue === sourceValue) {
        confirmedFields++;
        report.equal("PSTAT-03", { ...recoveryContext.scope, table: "playerSeasonStats", entity: pgid, field },
          found?.[field] ?? null, sourceValue);
      } else {
        ambiguousFields++;
      }
    }
  }
  report.note("PSTAT-RECOVERY", recoveryContext.scope, {
    archivedRows: priorRows.length, sourceBackedFields: [...stats.values()].reduce((total, row) =>
      total + Object.values(row).filter((value) => value != null).length, 0),
    verifiedOwners, ambiguousOwners, sourceUnavailable, confirmedFields, ambiguousFields,
    identityEvidence: "archived UID name and hometown must be unique and match unique PLAY rows in completed-season and rollover saves; source stat fields must also agree across both saves",
  });
  if (ambiguousFields) report.issue("skip", "PSTAT-03-GAP", recoveryContext.scope, {
    reason: "Source rows do not independently establish ownership and value for every retained field",
    fields: ambiguousFields,
  });

  // The supplied rollover reuses PGID 1002 across three distinct biographies; retain Daniel Cobbs' archive.
  const reusedPgid = "1002";
  const oldPgidRow = priorRows.find((row) => String(row.pgid) === reusedPgid);
  const retainedPgidRow = actualByPgid.get(reusedPgid);
  if (oldPgidRow && retainedPgidRow) {
    report.equal("PSTAT-03", { ...recoveryContext.scope, table: "playerSeasonStats", entity: reusedPgid,
      field: "recycled PGID does not inherit unverified stats" },
    statFields.map((field) => retainedPgidRow[field] ?? null), statFields.map((field) => oldPgidRow[field] ?? null));
  }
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
