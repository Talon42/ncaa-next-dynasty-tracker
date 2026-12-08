import Papa from "papaparse";
import { readFile } from "node:fs/promises";

export const reference = JSON.parse(await readFile(new URL("../fixtures/references.json", import.meta.url)));
export const integer = (value) => value == null || String(value).trim() === "" ? null : Number(value);
export const senior = (tgid) => ["245", "246"].includes(String(tgid));
export const rosterTeam = (pgid) => Math.floor(Number(pgid) / 85);
export const rosterPlayer = (row) => !senior(rosterTeam(row.PGID));
export const gameKey = (row) => [row.week, row.homeTgid, row.awayTgid].join("/");
export const forSeason = (context, table) => context.state[table].filter((row) =>
  row.dynastyId === context.scope.dynastyId && row.seasonYear === context.scope.year);

export function readSource(decoded) {
  return Object.fromEntries(decoded.files.map(({ name, text }) => {
    const parsed = Papa.parse(text, { header: true, skipEmptyLines: true });
    if (parsed.errors.length) throw new Error(name + ": " + parsed.errors[0].message);
    return [name.slice(0, -4), parsed.data];
  }));
}

export function compareRows(context, id, table, actual, expected, key, projection) {
  const actualByKey = new Map(actual.map((row) => [String(key(row)), row]));
  const expectedByKey = new Map(expected.map((row) => [String(key(row)), row]));
  const { report, scope } = context;
  report.equal(id, { ...scope, table, field: "unique actual keys" }, actualByKey.size, actual.length);
  report.equal(id, { ...scope, table, field: "unique expected keys" }, expectedByKey.size, expected.length);
  for (const [entity, target] of expectedByKey) {
    const observed = actualByKey.get(entity);
    const wanted = projection ? projection(target) : target;
    const found = observed && projection ? projection(observed) : observed;
    report.equal(id, { ...scope, table, entity }, found ?? null, wanted);
  }
  for (const entity of actualByKey.keys()) {
    report.check(id, { ...scope, table, entity }, expectedByKey.has(entity), {
      expected: "no extra key", actual: entity,
    });
  }
}

export function validateDecoder(context) {
  const { report, scope, decoded: { progress }, source } = context;
  const { dynastyPhase, seasonIndex, week, recruitingWeek, honorsAvailable } = progress;
  report.equal("DEC-02", scope, [
    seasonIndex, week, dynastyPhase.mcsa, dynastyPhase.mpsa, dynastyPhase.name, recruitingWeek ?? null,
  ], reference.progress[scope.fixture]);
  report.equal("DEC-02", { ...scope, field: "honorsAvailable" }, honorsAvailable, week > 16);
  for (const [table, field, key, expected] of reference.samples[scope.fixture] ?? []) {
    const row = source[table]?.find((row) => (field === "slot" ? row.SEWN + "/" + row.SGNM : row[field]) === key);
    report.equal("DEC-02", { ...scope, table, entity: key }, row
      ? Object.fromEntries(Object.keys(expected).map((name) => [name, row[name]])) : null, expected);
  }
}
