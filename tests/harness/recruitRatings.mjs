import { makeReplay, snapshot } from "./replay.mjs";
import { fixtureByRole } from "./fixtures.mjs";
import { readSource } from "../validators/source.mjs";
import { timed } from "./report.mjs";

const ratingFields = [
  "PSPD", "PSTR", "PAWR", "PAGI", "PACC", "PCTH", "PCAR", "PJMP", "PBTK",
  "PTAK", "PTHP", "PTHA", "PPBK", "PRBK", "PKPR", "PKAC", "PSTA",
];

function decode(raw, lookup) {
  const luvl = raw == null || String(raw).trim() === "" ? null : Number(raw);
  const value = luvl == null ? null : lookup.get(luvl) ?? null;
  return Number.isInteger(value) && value >= 0 && value <= 99 ? value : null;
}

export async function testProtectedRecruitRatingBackfill(app, report, fixtures, prepared, dynastyId) {
  const checkpoint = makeReplay(app, report, fixtures, prepared);
  const scope = { scenario: "protected historical recruit rating backfill", dynastyId, year: 2026 };
  const ms = report.step(scope);
  await timed(ms, "importsAndBackfill", async () => {
    const sourceOlder = readSource(prepared.get(fixtureByRole("recruitingStart").name));
    const sourceCurrent = readSource(prepared.get(fixtureByRole("midRecruiting").name));
    const carriedIds = new Set(sourceCurrent.RCWK.filter((row) => row.RCWK === "0").map((row) => Number(row.PRID)));
    const olderRows = new Map(sourceOlder.RCPT.map((row) => [Number(row.PRID), row]));
    const targetSource = sourceCurrent.RCPT.find((row) => Number(row.PRID) < 21000
      && carriedIds.has(Number(row.PRID)) && olderRows.has(Number(row.PRID)));
    report.check("RECR-05", scope, Boolean(targetSource), { expected: "carried freshman present in both real RCPT snapshots" });
    if (!targetSource) return;

    const targetId = Number(targetSource.PRID);
    const key = [dynastyId, 2026, targetId];
    const current = await app.db.offseasonRecruits.get(key);
    const legacy = { ...current, backfillTestMarker: "preserve-newer-row" };
    delete legacy.ratings;
    delete legacy.overallRating;
    await app.db.offseasonRecruits.put(legacy);
    const before = await snapshot(app.db);
    const result = await checkpoint({ scenario: "older original save fills protected display data", fixture: fixtureByRole("recruitingStart"), dynastyId });
    const after = result.state;
    const actual = after.offseasonRecruits.find((row) => row.dynastyId === dynastyId
      && row.seasonYear === 2026 && row.prid === targetId);
    const oldRow = before.offseasonRecruits.find((row) => row.dynastyId === dynastyId
      && row.seasonYear === 2026 && row.prid === targetId);
    const sourceOlderRow = olderRows.get(targetId);
    const lookup = new Map(sourceOlder.PRLU.map((row) => [Number(row.LUVL), Number(row.LURT)]));
    const expectedRatings = Object.fromEntries(ratingFields.map((field) => [field, decode(sourceOlderRow[field], lookup)]));
    report.equal("RECR-05", { ...scope, table: "offseasonRecruits", entity: targetId, field: "protected backfill result" },
      [result.result.preservedRecruiting, result.result.backfilledRecruitRatings, actual?.overallRating, actual?.ratings],
      [true, 1, decode(sourceOlderRow.POVR, lookup), expectedRatings]);
    const withoutRatingData = ({ ratings, overallRating, ...row }) => row;
    report.equal("RECR-05", { ...scope, table: "offseasonRecruits", entity: targetId, field: "preserved newer snapshot" },
      withoutRatingData(actual), withoutRatingData(oldRow));

    for (const table of Object.keys(before)) {
      if (table === "dynasties" || table === "offseasonRecruits") continue;
      const rows = (state) => state[table].filter((row) => row.dynastyId === dynastyId);
      report.equal("RECR-05", { ...scope, table, field: "unrelated archive data" }, rows(after), rows(before));
    }
    const sameBoardExceptTarget = (state) => state.offseasonRecruits
      .filter((row) => row.dynastyId === dynastyId && row.seasonYear === 2026 && row.prid !== targetId);
    report.equal("RECR-05", { ...scope, table: "offseasonRecruits", field: "unrelated class records" },
      sameBoardExceptTarget(after), sameBoardExceptTarget(before));
    const inSeasonRows = (state) => state.recruits.filter((row) => row.dynastyId === dynastyId && row.seasonYear === 2026);
    report.equal("RECR-05", { ...scope, table: "recruits", field: "historical in-season archive" },
      inSeasonRows(after), inSeasonRows(before));
    report.equal("RECR-05", { ...scope, field: "newer season import remains current" },
      after.dynasties.find((row) => row.id === dynastyId).currentYear, 2027);
  });
}
