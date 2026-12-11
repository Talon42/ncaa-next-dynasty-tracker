import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import Papa from "papaparse";
import { coachContract } from "../src/domain/coaches/coachContract.js";
import { dynastySaveBytesToCsvFiles } from "../src/import/decoder/dynastySaveToCsvFiles.js";

test("coach contract uses a one-based current year and remaining years from the archive", () => {
  assert.deepEqual(coachContract({ tgid: "51", contractYear: 1, contractLength: 3 }), { year: 2, totalYears: 5 });
  assert.deepEqual(coachContract({ tgid: "51", contractYear: 4, contractLength: 0 }), { year: 5, totalYears: 5 });
  assert.equal(coachContract({ tgid: "511", contractYear: 1, contractLength: 3 }), null);
  assert.equal(coachContract({ contractYear: null, contractLength: 0 }), null);
  assert.equal(coachContract({ tgid: "51", contractYear: 0, contractLength: 0 }), null);
  assert.equal(coachContract({ contractYear: 1, contractLength: -1 }), null);
});

test("production coach fields give Michigan's coach Year 1 of 3 in the Week 6 save", () => {
  const layout = JSON.parse(readFileSync(new URL("../src/import/decoder/layouts/ncaa_next_required_layout.json", import.meta.url)));
  const saveBytes = readFileSync(new URL("./fixtures/saves/03_week6", import.meta.url));
  const { files } = dynastySaveBytesToCsvFiles({ layout, saveBytes });
  const csv = files.find(({ name }) => name === "COCH.csv");
  const coach = Papa.parse(csv.text, { header: true, skipEmptyLines: true }).data.find(({ TGID }) => TGID === "51");
  assert.equal(coach.CCID, "103");
  assert.deepEqual(coachContract({ tgid: coach.TGID,
    contractYear: Number(coach.CCYR), contractLength: Number(coach.CCFY) }), { year: 1, totalYears: 3 });
});
