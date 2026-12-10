import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { dynastySaveBytesToCsvFiles } from "../src/import/decoder/dynastySaveToCsvFiles.js";
import { mergeMagazineEditions, nextInjurySnapshot } from "../src/import/magazineArchive.js";

const layout = JSON.parse(readFileSync(new URL("../src/import/decoder/layouts/ncaa_next_required_layout.json", import.meta.url), "utf8"));
function decodeProgress(name) {
  return dynastySaveBytesToCsvFiles({
    layout,
    saveBytes: readFileSync(new URL(`./fixtures/saves/${name}`, import.meta.url)),
  }).progress;
}
const decode = (name) => decodeProgress(name).magazineCovers;

test("Week 6 save supplies the current and prior magazine editions", () => {
  const covers = decode("03_week6");
  assert.deepEqual(covers.map(({ week }) => week), [0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(covers[6], {
    week: 6, teamId: "102", headline: "Battle for the Big Ten",
    summary: "Jordan's play leads USC to a 42-12 win over Washington.",
    featuredPlayer: "Waymond Jordan",
    game: {
      week: 5, awayTeamId: "110", homeTeamId: "102", awayScore: 12, homeScore: 42,
      periods: [{ period: 1, away: 3, home: 7 }, { period: 2, away: 0, home: 14 },
        { period: 3, away: 9, home: 7 }, { period: 4, away: 0, home: 14 }],
    },
  });
  assert.equal(covers[0].headline, "One to Watch");
});

test("rollover retains old covers by season and does not manufacture an edition for a gap", () => {
  const complete = decode("05_seasoncomplete");
  const rollover = decode("09_newpreseason");
  let archive = mergeMagazineEditions(undefined, 2026, complete);
  archive = mergeMagazineEditions(archive, 2027, rollover);
  assert.equal(archive[2026][6].headline, "Battle for the Big Ten");
  assert.equal(archive[2026][16], undefined);
  assert.equal(archive[2027][0].headline, "Up to the Challenge!");
  assert.deepEqual(Object.keys(archive[2027]), ["0"]);
});

test("a protected refresh can backfill missing editions without replacing any newer copy", () => {
  const newest = { week: 1, headline: "New headline", teamId: "51" };
  const previous = mergeMagazineEditions(undefined, 2026, [newest]);
  const incoming = decode("02_week1");
  const patched = mergeMagazineEditions(previous, 2026, incoming, { preserve: true });
  assert.equal(patched[2026][0].headline, "One to Watch");
  assert.equal(patched[2026][1], newest);
  assert.equal(mergeMagazineEditions(patched, 2026, incoming, { preserve: true }), patched);
  assert.equal(mergeMagazineEditions(patched, 2026, undefined), patched);
});


test("existing covers can gain context without rewriting a protected edition", () => {
  const full = decode("03_week6")[6];
  const { game, featuredPlayer, ...old } = full;
  const previous = mergeMagazineEditions(undefined, 2026, [old]);
  const enriched = mergeMagazineEditions(previous, 2026, [full], { preserve: true });
  assert.deepEqual(enriched[2026][6], full);
  assert.equal(mergeMagazineEditions(enriched, 2026, [old]), enriched);
});

test("Week 6 INJY joins current roster players and applies decoded 85+ OVR", () => {
  const current = decodeProgress("03_week6");
  assert.equal(current.notableInjuries.length, 39);
  assert.ok(current.notableInjuries.every((player) => player.overall >= 85));
  assert.deepEqual(current.notableInjuries.slice(0, 2).map(({ name, overall }) => [name, overall]),
    [["Jadan Baugh", 96], ["Trinidad Chambliss", 95]]);
  assert.ok(current.notableInjuries.some(({ overall }) => overall === 85));
  const snapshot = nextInjurySnapshot(undefined, 2026, current);
  assert.equal(nextInjurySnapshot(snapshot, 2026, { week: 5, notableInjuries: [] }), snapshot);
  assert.deepEqual(nextInjurySnapshot(snapshot, 2026, decodeProgress("05_seasoncomplete")).players, []);
  assert.equal(decode("01_preseason")[0].game, undefined);
});
