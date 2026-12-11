import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import Papa from "papaparse";
import { identifyBowlGames } from "../src/domain/games/gameResults.js";
import { dynastySaveBytesToCsvFiles } from "../src/import/decoder/dynastySaveToCsvFiles.js";
import { buildMagazineTeamAliases, getMagazineContext, magazineAwardNames } from "../src/features/dynastyHome/magazineContext.js";

const layout = JSON.parse(readFileSync(new URL("../src/import/decoder/layouts/ncaa_next_required_layout.json", import.meta.url), "utf8"));
function fromSave(filename) {
  const { files, progress } = dynastySaveBytesToCsvFiles({
    layout, saveBytes: readFileSync(new URL(`./fixtures/saves/${filename}`, import.meta.url)),
  });
  const rows = (name) => Papa.parse(files.find((file) => file.name === `${name}.csv`).text,
    { header: true, skipEmptyLines: true, dynamicTyping: true }).data;
  const games = identifyBowlGames(rows("SCHD").map((row) => ({
    seasonYear: 2026, week: row.SEWN, sgnm: row.SGNM, homeTgid: row.GHTG, awayTgid: row.GATG,
    kickoffMinutes: row.GTOD, homeScore: row.GSTA ? row.GHSC : null, awayScore: row.GSTA ? row.GASC : null,
  })), rows("BOWL").map((row) => ({ seasonYear: 2026, sewn: row.SEWN, sgnm: row.SGNM, bnme: row.BNME })));
  const teamAliases = buildMagazineTeamAliases(rows("TEAM").map((row) => ({
    tgid: row.TGID, tdna: row.TDNA, tmna: row.TMNA, tmab: row.TMAB,
  })));
  return (week) => getMagazineContext(progress.magazineCovers.find((cover) => cover.week === week),
    { games, teamAliases, awardNames: magazineAwardNames([]) });
}

test("real Florida–Oregon State playoff cover shows kickoff and never spoils the archived preview", () => {
  for (const fixture of ["04_endseason", "05_seasoncomplete"]) {
    assert.deepEqual(fromSave(fixture)(17).game, {
      week: 17, awayTeamId: "27", homeTeamId: "75", label: "CFP - Round 1",
      awayScore: null, homeScore: null, kickoffMinutes: 720, final: false,
    });
  }
});

test("real team and award covers provide relevant context and preserve a verified box score", () => {
  const context = fromSave("05_seasoncomplete");
  assert.deepEqual(context(2).game, {
    week: 1, awayTeamId: "44", homeTeamId: "73", awayScore: 39, homeScore: 31,
    kickoffMinutes: 1170, label: undefined, final: true,
  });
  assert.equal(context(6).game.periods.length, 4);
  assert.equal(context(9).record, "8-1");
  assert.equal(context(9).game, undefined);
  assert.equal(context(15).award, "Heisman Memorial Trophy");
  assert.equal(context(15).game, undefined);
});

test("a preview requires a unique schedule match and does not reuse another week's result", () => {
  const cover = { week: 8, teamId: "103", headline: "Itchin' for the Fight",
    summary: "Utah's focus shifts to their highly anticipated game with Notre Dame." };
  const matchup = { week: 9, awayTgid: "103", homeTgid: "68", awayScore: 24, homeScore: 27, kickoffMinutes: 900 };
  const unrelated = { week: 8, awayTgid: "103", homeTgid: "3", awayScore: null, homeScore: null };
  const teamAliases = buildMagazineTeamAliases([
    { tgid: "103", tdna: "Utah" }, { tgid: "68", tdna: "Notre Dame", tmna: "Fighting Irish" },
    { tgid: "3", tdna: "Alabama" },
  ]);
  const context = (games, story = cover) => getMagazineContext(story, { games, teamAliases, awardNames: [] });
  assert.deepEqual(context([unrelated, matchup]).game, {
    week: 9, awayTeamId: "103", homeTeamId: "68", awayScore: null, homeScore: null,
    kickoffMinutes: 900, label: undefined, final: false,
  });
  assert.equal(context([matchup, { ...matchup, week: 8 }]).game, undefined);
  assert.equal(context([unrelated, { ...matchup, week: 7 }]).game, undefined);
  assert.equal(context([unrelated], { ...cover, headline: "Up in the polls", summary: "Utah moves up after a win." }).game, undefined);
});

test("legacy champion editions identify a final without inventing missing quarter scores", () => {
  const cover = { week: 23, teamId: "70", headline: "Numero Uno!", featuredPlayer: "Whitt Newbauer",
    summary: "The Newbauer-led Buckeyes are your 2028 National Champions." };
  const title = { week: 22, awayTgid: "70", homeTgid: "51", awayScore: 27, homeScore: 17, bowlName: "Nat Championship" };
  const context = (story, games) => getMagazineContext(story, { games, teamAliases: new Map(), awardNames: [] });
  assert.deepEqual(context(cover, [title]).game, {
    week: 22, awayTeamId: "70", homeTeamId: "51", awayScore: 27, homeScore: 17,
    label: "National Championship", final: true,
  });
  assert.equal(context(cover, [{ ...title, homeScore: 28 }]).game, undefined);
  assert.equal(context(cover, [{ ...title, week: 24 }]).game, undefined);
});
