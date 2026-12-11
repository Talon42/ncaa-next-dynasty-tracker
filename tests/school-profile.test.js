import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { dynastySaveBytesToCsvFiles } from "../src/import/decoder/dynastySaveToCsvFiles.js";
import { buildSchoolProfiles, prestigeStars } from "../src/domain/games/schoolProfile.js";

test("Week 6 derives Michigan's school details from its production TEAM and STAD rows", () => {
  const layout = JSON.parse(readFileSync(new URL("../src/import/decoder/layouts/ncaa_next_required_layout.json", import.meta.url)));
  const { progress } = dynastySaveBytesToCsvFiles({ layout,
    saveBytes: readFileSync(new URL("./fixtures/saves/03_week6", import.meta.url)),
  });
  assert.deepEqual(progress.schoolProfiles["51"], {
    stadiumName: "Michigan Stadium", city: "Ann Arbor", state: "MI",
    stadiumRank: 10, averageAttendance: 112402, academicPrestige: 6,
  });
});
test("ambiguous stadiums and missing or out-of-range ratings stay unavailable", () => {
  const venues = [{ SGID: 22, SNAM: "A", STDR: 1 }, { SGID: 22, SNAM: "B", STDR: 2 }];
  const teams = [{ TGID: 3, SGID: 22, TMAA: 0, TMAR: 7 }, { TGID: 511, SGID: 22, TMAA: 1000, TMAR: 4 }];
  assert.deepEqual(buildSchoolProfiles(teams, venues), {});
  assert.equal(prestigeStars(6), 6);
  assert.equal(prestigeStars(0), null);
});
