import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { impactPlayerIds } from "../src/domain/players/playerRosterIds.js";
import { dynastySaveBytesToCsvFiles } from "../src/import/decoder/dynastySaveToCsvFiles.js";

test("impact player slots include zero, deduplicate, and ignore the 127 sentinel", () => {
  assert.deepEqual(impactPlayerIds({ TGID: 51, TPIO: "0", TPID: 84, TSI1: 0, TSI2: 127 }), [4335, 4419]);
  assert.deepEqual(impactPlayerIds({ TGID: 51, TPIO: 127, TPID: 85, TSI1: "", TSI2: null }), []);
  assert.equal(impactPlayerIds({ TGID: 51 }), undefined);
});

test("Michigan's four TEAM impact slots resolve to their active PLAY records in the Week 6 save", async () => {
  const [saveBytes, layout] = await Promise.all([
    readFile(new URL("./fixtures/saves/03_week6", import.meta.url)),
    readFile(new URL("../src/import/decoder/layouts/ncaa_next_required_layout.json", import.meta.url), "utf8").then(JSON.parse),
  ]);
  const { progress } = dynastySaveBytesToCsvFiles({ saveBytes, layout });
  assert.deepEqual(progress.impactPlayersByTeam[51], [4407, 4379, 4400, 4346]);
});
