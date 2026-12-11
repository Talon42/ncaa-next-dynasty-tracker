import test from "node:test";
import assert from "node:assert/strict";
import { addRecordSeason, careerRecordMarks, createRecordBaseline, currentRecordMarks,
  latestRecordMilestones, recordsForEdition, schoolRecordsAvailable, watchPlayerRecords } from "../src/domain/records/playerRecords.js";

const player = (playerUid, tgid, seasonYear, passYds) => ({ playerUid, tgid, seasonYear, passYds });
const key = "season:passYds";
const marks = (rows) => currentRecordMarks(createRecordBaseline(), rows);
const refresh = (previous, rows, week, final = false, seasonYear = 2028) =>
  watchPlayerRecords(previous, marks(rows), { seasonYear, week, final, teamIds: ["A"] });

test("single-season holds ties; career uses permanent identity and school totals exclude transfers out", () => {
  const historical = addRecordSeason(createRecordBaseline(), [
    player("p1", "A", 2027, 2000), player("p2", "A", 2027, 2200),
    { ...player("p3", "A", 2027, 2200), pgid: 42 }, player("senior", "511", 2027, 9999),
  ]);
  historical.marks = careerRecordMarks(historical);
  const now = currentRecordMarks(historical, [
    player("p1", "B", 2028, 1800), { ...player("p4", "A", 2028, 1900), pgid: 42 },
  ]);
  assert.deepEqual(now.get(key).holders.map((p) => p.playerUid), ["p2", "p3"]);
  assert.equal(now.get("career:passYds").value, 3800);
  assert.equal(now.get("career:passYds").holders[0].teamId, "B");
  assert.equal(now.get("A/schoolCareer:passYds").value, 2200);
  assert.equal(now.get("B/schoolCareer:passYds").value, 1800);
});

test("refresh seeds baseline, saves first-seen editions, ignores ties, repeats and stale imports", () => {
  const first = refresh(null, [player("old", "A", 2028, 1000)], 3);
  const tie = refresh(first, [player("new", "A", 2028, 1000)], 4);
  assert.deepEqual(first.editions, {});
  assert.deepEqual(tie.editions, {});
  const broken = refresh(tie, [player("new", "A", 2028, 1200)], 7);
  const event = recordsForEdition(broken, 2028, 7).find((e) => e.key === key);
  assert.deepEqual([event.value, event.previousValue, event.afterWeek, event.week], [1200, 1000, 4, 7]);
  assert.equal(recordsForEdition(broken, 2028, 6).length, 0);
  const repeat = refresh(broken, [player("new", "A", 2028, 1300)], 8);
  assert.deepEqual(recordsForEdition(repeat, 2028, 8), []);
  assert.equal(refresh(repeat, [player("bad", "A", 2028, 9999)], 5), repeat);
  const drop = refresh(repeat, [player("bad", "A", 2028, 1050)], 9);
  assert.equal(drop.marks[key].value, 1300);
});

test("final edition stays on later editions of the same season, but not next preseason", () => {
  const first = refresh(null, [player("old", "A", 2028, 1000)], 20);
  const final = refresh(first, [player("new", "A", 2028, 1200)], 22, true);
  assert.equal(latestRecordMilestones(final).find((event) => event.key === key).value, 1200);
  assert.deepEqual(recordsForEdition(final, 2028, 23), recordsForEdition(final, 2028, 22));
  const preseason = refresh(final, [], 0, false, 2029);
  assert.deepEqual(recordsForEdition(preseason, 2029, 0), []);
  assert.deepEqual(recordsForEdition(preseason, 2028, 22), recordsForEdition(final, 2028, 22));
});


test("Year 1 silently seeds school records; real FBS benchmarks and Year 2 school breaks are distinct", () => {
  const options = { teamIds: ["A"], schoolAfterYear: 2028, benchmarkOnly: true };
  const fresh = watchPlayerRecords(null, marks([player("first", "A", 2028, 1000)]),
    { ...options, seasonYear: 2028, week: 1, final: false });
  const final = watchPlayerRecords(fresh, marks([player("first", "A", 2028, 1500)]),
    { ...options, seasonYear: 2028, week: 24, final: true });
  assert.equal(final.marks["A/schoolSeason:passYds"].value, 1500);
  assert.equal(recordsForEdition(final, 2028, 24, options).length, 0);
  const legacy = refresh(fresh, [player("first", "A", 2028, 1500)], 24, true);
  assert.equal(latestRecordMilestones(legacy, options).length, 0);
  const next = watchPlayerRecords(final, marks([player("next", "A", 2029, 1550)]),
    { ...options, seasonYear: 2029, week: 9, final: false });
  assert.equal(recordsForEdition(next, 2029, 9, options).find((row) => row.scope === "A/schoolSeason").previousValue, 1500);
  assert.equal(schoolRecordsAvailable({ startYear: 2028, currentYear: 2029 }, 2028), false);
  assert.equal(schoolRecordsAvailable({ startYear: 2028, lastDynastyImport: { seasonYear: 2029 } }, 2029), true);
});
