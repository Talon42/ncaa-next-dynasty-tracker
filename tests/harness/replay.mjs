import { timed } from "./report.mjs";
import { decodeFixture, importFixture } from "./fixtures.mjs";

export const startYear = 2026;

export async function snapshot(db) {
  return db.transaction("r", db.tables, async () => Object.fromEntries(
    await Promise.all(db.tables.map(async (table) => [table.name, await table.toArray()])),
  ));
}

export function makeReplay(app, report, fixtures) {
  const prepared = new Map();
  return async function runCheckpoint({ scenario, index, dynastyId, confirm, before, validate }) {
    const fixture = fixtures[index];
    let decoded = prepared.get(index);
    const scope = { scenario, fixture: fixture.name, sha256: fixture.sha256, dynastyId };
    const ms = report.step(scope);
    if (!decoded) {
      decoded = await timed(ms, "decode", () => decodeFixture(app, fixture));
      prepared.set(index, decoded);
    }
    Object.assign(scope, {
      year: startYear + decoded.progress.seasonIndex, week: decoded.progress.week,
      phase: decoded.progress.dynastyPhase.name, recruitingWeek: decoded.progress.recruitingWeek,
    });
    Object.assign(report.steps.at(-1), scope);
    const previews = [];
    const result = await timed(ms, "import", () => importFixture(app, dynastyId, decoded, (preview) => {
      previews.push(preview);
      return confirm?.(preview) ?? true;
    }));
    const state = await timed(ms, "snapshot", () => snapshot(app.db));
    const context = { app, report, scope, state, before, decoded, fixture, result, previews };
    if (validate) await timed(ms, "validators", () => validate(context));
    return context;
  };
}
