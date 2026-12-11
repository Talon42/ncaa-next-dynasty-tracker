import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import Papa from "papaparse";
import { dynastySaveBytesToCsvFiles } from "../src/import/decoder/dynastySaveToCsvFiles.js";
import { buildGameBoxScores, gameBoxSlot, mergeGameBoxScore } from "../src/domain/games/gameBoxScores.js";

const layout = JSON.parse(readFileSync(new URL("../src/import/decoder/layouts/ncaa_next_required_layout.json", import.meta.url), "utf8"));
const decode = (file) => dynastySaveBytesToCsvFiles({ layout,
  saveBytes: readFileSync(new URL(`./fixtures/saves/${file}`, import.meta.url)),
});
const csv = (files, name) => Papa.parse(files.find((file) => file.name === `${name}.csv`).text,
  { header: true, dynamicTyping: true, skipEmptyLines: true }).data;

test("first-week standout lines reproduce three independent one-game offensive totals", () => {
  const { progress, files } = decode("02_week1");
  const lines = Object.values(progress.gameBoxScores).flatMap((game) => game.boxScore.standouts);
  const totals = new Map(csv(files, "PSOF").map((row) => [row.PGID, row]));
  const noah = lines.find(({ name, kind }) => name === "Noah Kim" && kind === "Passing");
  assert.equal(noah.yards, 406);
  assert.deepEqual([noah.completions, noah.attempts, noah.yards, noah.totalTouchdowns],
    [26, 33, 406, 5]);
  for (const line of lines) {
    const total = totals.get(line.sourcePlayerId);
    assert.equal(total.sgmp, 1);
    if (line.kind === "Passing") {
      assert.deepEqual([line.completions, line.attempts, line.yards, line.totalTouchdowns],
        [total.sacm, total.saat, total.saya, (total.satd ?? 0) + (total.sutd ?? 0)]);
    } else if (line.kind === "Rushing") {
      assert.deepEqual([line.attempts, line.yards], [total.suat, total.suya]);
    } else {
      assert.deepEqual([line.receptions, line.yards], [total.scca, total.scya]);
    }
  }
});

test("completed season keeps validated line scores including overtime, even with no standouts", () => {
  const { progress } = decode("05_seasoncomplete");
  const games = Object.values(progress.gameBoxScores);
  assert.equal(games.length, 934);
  assert.equal(games.filter(({ boxScore }) => boxScore.periods.length > 4).length, 43);
  assert.ok(games.some(({ boxScore }) => !boxScore.standouts.length));
  for (const game of games) {
    assert.equal(game.boxScore.periods.reduce((sum, row) => sum + row.home, 0), game.homeScore);
    assert.equal(game.boxScore.periods.reduce((sum, row) => sum + row.away, 0), game.awayScore);
  }
  const nextYear = decode("09_newpreseason").progress;
  assert.deepEqual(nextYear.gameBoxScores, {});
});

test("malformed totals and ambiguous slots do not acquire any game details", () => {
  const game = { SEWN: 3, SGNM: 5, GSTA: 1, GATG: 3, GHTG: 1, GASC: 7, GHSC: 0 };
  const quarters = [1, 2, 3, 4].map((GQTR) => ({ ...game, GQTR, GASC: 3, GHSC: 0 }));
  const players = [{ PGID: 85, FirstName: "Test", LastName: "Player" }];
  assert.deepEqual(buildGameBoxScores({ schedule: [game], quarters, players }), {});
  assert.deepEqual(buildGameBoxScores({ schedule: [game, { ...game, GHTG: 5 }], quarters, players }), {});
});

test("box additions preserve existing details only for the same scored game", () => {
  const game = { week: 2, sgnm: 3, awayTgid: "10", homeTgid: "11", awayScore: 24, homeScore: 16 };
  const earlier = { ...game, boxScore: { periods: [{ away: 24, home: 16 }], standouts: [] } };
  const incoming = { ...game, boxScore: { periods: [], standouts: [{ name: "One" }] } };
  assert.notEqual(gameBoxSlot(game), gameBoxSlot({ ...game, sgnm: 4 }));
  assert.deepEqual(mergeGameBoxScore(game, earlier, incoming, { preserve: true }),
    { periods: earlier.boxScore.periods, standouts: incoming.boxScore.standouts });
  assert.equal(mergeGameBoxScore({ ...game, awayScore: 35 }, earlier, incoming), undefined);
  assert.equal(mergeGameBoxScore(game, earlier, { ...incoming, week: 3 }), earlier.boxScore);
});
