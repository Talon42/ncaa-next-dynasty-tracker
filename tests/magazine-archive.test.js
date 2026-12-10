import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { dynastySaveBytesToCsvFiles } from "../src/import/decoder/dynastySaveToCsvFiles.js";
import { mergeMagazineEditions } from "../src/import/magazineArchive.js";

const layout = JSON.parse(readFileSync(new URL("../src/import/decoder/layouts/ncaa_next_required_layout.json", import.meta.url), "utf8"));
function decode(name) {
  return dynastySaveBytesToCsvFiles({
    layout,
    saveBytes: readFileSync(new URL(`./fixtures/saves/${name}`, import.meta.url)),
  }).progress.magazineCovers;
}

test("Week 6 save supplies the current and prior magazine editions", () => {
  const covers = decode("03_week6");
  assert.deepEqual(covers.map(({ week }) => week), [0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(covers[6], {
    week: 6, teamId: "102", headline: "Battle for the Big Ten",
    summary: "Jordan's play leads USC to a 42-12 win over Washington.",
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
