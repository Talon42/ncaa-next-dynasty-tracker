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

test("venue lookup prefers the selected save over the published home field", async () => {
  const { schoolVenue } = await import("../src/domain/games/schoolVenue.js");
  assert.deepEqual(schoolVenue({ tdna: "Akron", schoolProfile: { stadiumName: "Rubber Bowl" } }),
    { name: "Rubber Bowl", reference: false });
  assert.deepEqual(schoolVenue({ tdna: "Akron", schoolProfile: { stadiumName: "" } }),
    { name: "InfoCision Stadium – Summa Health Field", reference: true });
  assert.deepEqual(schoolVenue(undefined, "Michigan"), { name: "Michigan Stadium", reference: true });
  assert.deepEqual(schoolVenue({ tdna: "NC A&T State" }), { name: "Truist Stadium", reference: true });
  assert.equal(schoolVenue({ tdna: "Custom University", tgid: "51" }), null);
});
