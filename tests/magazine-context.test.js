import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import Papa from "papaparse";
import { identifyBowlGames } from "../src/domain/games/gameResults.js";
import { dynastySaveBytesToCsvFiles } from "../src/import/decoder/dynastySaveToCsvFiles.js";
import { buildMagazineTeamAliases } from "../src/domain/games/magazineMatchups.js";
import { gameFinalRecords, gamePreviewRecords } from "../src/domain/games/gameFinalRecords.js";
import { getMagazineContext, magazineAwardNames, magazineGameRecords } from "../src/features/dynastyHome/magazineContext.js";
import { magazineTeamSnapshot } from "../src/features/dynastyHome/magazineTeamSnapshot.js";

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
    tgid: row.TGID, tdna: row.TDNA, tmna: row.TMNA, tsna: row.TSNA,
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
  const { periods, ...opener } = context(2).game;
  assert.deepEqual(opener, {
    week: 1, awayTeamId: "44", homeTeamId: "73", awayScore: 39, homeScore: 31,
    label: undefined, kickoffMinutes: 1170, final: true,
  });
  assert.equal(periods.length, 5);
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
    label: "National Championship", kickoffMinutes: undefined, final: true,
  });
  assert.equal(context(cover, [{ ...title, homeScore: 28 }]).game, undefined);
  assert.equal(context(cover, [{ ...title, week: 24 }]).game, undefined);
});

test("a named opponent and unique prior scheduled final cover unfamiliar result wording", () => {
  const cover = { week: 10, teamId: "3", headline: "Great Escape",
    summary: "Alabama squeezes by LSU in annual Rivalry Game." };
  const game = { week: 9, awayTgid: "45", homeTgid: "3", awayScore: 27, homeScore: 28 };
  const teamAliases = buildMagazineTeamAliases([
    { tgid: "3", tdna: "Alabama" }, { tgid: "45", tdna: "LSU" }, { tgid: "9", tdna: "Auburn" },
  ]);
  const context = (story, games) => getMagazineContext(story, { games, teamAliases, awardNames: [] });
  assert.equal(context(cover, [game]).game.homeScore, 28);
  assert.equal(context(cover, [{ ...game, week: 10 }]).game.homeScore, 28);
  assert.equal(context(cover, [{ ...game, awayTgid: "9" }]).game, undefined);
  const preview = { ...cover, summary: "Alabama prepares for its rivalry game with LSU." };
  const future = context(preview, [{ ...game, week: 10 }]).game;
  assert.equal(future.final, false);
  assert.equal(future.homeScore, null);
  assert.equal(context({ ...cover, summary: "Alabama and LSU move up in the latest rankings." }, [game]).game, undefined);
  assert.equal(context({ ...cover, summary: "Alabama (8-1) squeaks by LSU in rivalry game." }, [game]).game.homeScore, 28);
});

test("a narrow escape against a named opponent takes precedence over a season descriptor", () => {
  const cover = { week: 11, teamId: "103", headline: "Sigh of Relief",
    summary: "Utes remain undefeated after a scare against Arizona State." };
  const teams = [{ tgid: 103, tdna: "Utah", tmna: "Utes" }, { tgid: 8, tdna: "Arizona State", tmna: "Sun Devils" },
    { tgid: 7, tdna: "Arizona", tmna: "Wildcats" }];
  const periods = [{ period: 1, away: 7, home: 7 }, { period: 2, away: 7, home: 0 },
    { period: 3, away: 7, home: 7 }, { period: 4, away: 7, home: 13 }];
  const matchup = { week: 10, awayTgid: "103", homeTgid: "8", awayScore: 28, homeScore: 27, boxScore: { periods } };
  const context = (games, story = cover) => getMagazineContext(story,
    { games, teamAliases: buildMagazineTeamAliases(teams), awardNames: [] });
  assert.deepEqual(context([matchup]).game, {
    week: 10, awayTeamId: "103", homeTeamId: "8", awayScore: 28, homeScore: 27,
    label: undefined, kickoffMinutes: undefined, final: true, periods,
  });
  assert.equal(context([{ ...matchup, week: 11 }]).game?.final, true);
  assert.equal(context([{ ...matchup, homeTgid: "7" }]).game, undefined);
  assert.equal(context([matchup, { ...matchup, week: 11 }]).game, undefined);
  assert.equal(context([matchup], { ...cover, summary: "The undefeated Utes and Arizona State both rise in the rankings." }).game, undefined);
});

test("a real unscored-caption matchup has archived quarter data and displays as final", () => {
  const result = fromSave("11_endseason")(4).game;
  assert.ok(result.final);
  assert.ok(result.periods.length >= 4);
  assert.equal(result.periods.reduce((sum, point) => sum + point.home, 0), result.homeScore);
  assert.equal(result.periods.reduce((sum, point) => sum + point.away, 0), result.awayScore);
});

test("snapshot scoring ranks use games through the edition and later polls retain their saved week in the tooltip", () => {
  const teams = [{ tgid: "51", cgid: "1" }, { tgid: "70", cgid: "1" }, { tgid: "76", cgid: "1" }];
  const games = [
    { week: 7, awayTgid: "70", homeTgid: "51", awayScore: 14, homeScore: 36 },
    { week: 7, awayTgid: "76", homeTgid: "70", awayScore: 42, homeScore: 10 },
    { week: 8, awayTgid: "51", homeTgid: "70", awayScore: 99, homeScore: 0 },
  ];
  const cover = { teamId: "51", week: 7, summary: "What do the first Bowl Rankings say?" };
  const poll = { week: 12, ap: [{ teamId: "51", rank: 4 }], bowl: [{ teamId: "51", rank: 6 }] };
  const shown = magazineTeamSnapshot(cover, { teams, games }, poll);
  assert.deepEqual(shown.stats.map(({ label, rank }) => [label, rank]), [
    ["Scoring offense", 2], ["Scoring defense", 2],
  ]);
  assert.deepEqual(shown.poll, { rank: 6, title: "No. 6 in the saved Bowl rankings · Week 12" });
});

test("team snapshot selects the two best available stat ranks, not fixed scoring categories", () => {
  const teams = [{ tgid: "51", cgid: "1" }, { tgid: "70", cgid: "1" }, { tgid: "76", cgid: "1" }];
  const games = [
    { week: 7, awayTgid: "70", homeTgid: "51", awayScore: 14, homeScore: 36 },
    { week: 7, awayTgid: "76", homeTgid: "70", awayScore: 42, homeScore: 10 },
  ];
  const rawTeamStats = [
    { tgid: "51", tsoy: 5000, tsop: 3000, tsor: 2000, tsdp: 2200, tsdy: 1200 },
    { tgid: "70", tsoy: 4000, tsop: 2500, tsor: 1500, tsdp: 3000, tsdy: 1500 },
    { tgid: "76", tsoy: 3500, tsop: 2000, tsor: 1500, tsdp: 3100, tsdy: 1500 },
  ];
  const shown = magazineTeamSnapshot({ teamId: "51", week: 7, headline: "Indiana stands out" },
    { teams, games, rawTeamStats }, null);
  assert.equal(shown.poll, null);
  assert.deepEqual(shown.stats.map(({ label, rank }) => [label, rank]), [
    ["Total offense", 1], ["Pass offense", 1],
  ]);
});

test("box score team records stop at the displayed game, including same-week ordering", () => {
  const game = { week: 6, awayTeamId: "1", homeTeamId: "2", final: true };
  const rows = [
    { week: 5, sgnm: 4, awayTgid: "2", homeTgid: "3", awayScore: 35, homeScore: 14 },
    { week: 6, sgnm: 2, awayTgid: "1", homeTgid: "4", awayScore: 14, homeScore: 21 },
    { week: 6, sgnm: 7, awayTgid: "1", homeTgid: "2", awayScore: 28, homeScore: 17 },
    { week: 6, sgnm: 8, awayTgid: "2", homeTgid: "4", awayScore: 24, homeScore: 3 },
    { week: 7, sgnm: 1, awayTgid: "1", homeTgid: "3", awayScore: 28, homeScore: 0 },
  ];
  assert.deepEqual(magazineGameRecords(game, rows), { "1": "1-1", "2": "1-1" });
  assert.deepEqual(magazineGameRecords({ ...game, final: false }, rows), {});
  assert.deepEqual(gameFinalRecords(rows[2], rows), { "1": "1-1", "2": "1-1" });
  assert.deepEqual(gameFinalRecords({ ...rows[2], sgnm: 5 }, rows), {});
  assert.deepEqual(gameFinalRecords(rows[3], rows), { "2": "2-1", "4": "1-1" });
});


test("postgame conference records include the game but not later games or postseason", () => {
  const conf = new Map([["1", "3"], ["2", "3"], ["3", "11"], ["4", "5"]]);
  const early = { week: 6, sgnm: 1, awayTgid: "1", homeTgid: "2", awayScore: 24, homeScore: 10 };
  const postseason = { week: 16, sgnm: 1, awayTgid: "1", homeTgid: "2", awayScore: 10, homeScore: 24, bowlName: "American Championship" };
  const nonConference = { week: 5, sgnm: 2, awayTgid: "1", homeTgid: "3", awayScore: 0, homeScore: 21 };
  const independent = { week: 7, sgnm: 1, awayTgid: "1", homeTgid: "4", awayScore: 0, homeScore: 10 };
  const games = [early, postseason, nonConference, independent];
  assert.deepEqual(gameFinalRecords(early, games, conf), { "1": "1-1, 1-0 American", "2": "0-1, 0-1 American" });
  assert.deepEqual(gameFinalRecords(postseason, games, conf), { "1": "1-3, 1-0 American", "2": "1-1, 0-1 American" });
  assert.deepEqual(gameFinalRecords(independent, games, conf), { "1": "1-2, 1-0 American", "4": "1-0" });
});


test("pregame records respect both the edition week and the matchup week", () => {
  const conf = new Map([["1", "3"], ["2", "3"], ["3", "3"], ["4", "11"]]);
  const game = (week, awayTgid, homeTgid, awayScore, homeScore) => ({ week, awayTgid, homeTgid, awayScore, homeScore });
  const matchup = game(8, "1", "2", 24, 10);
  const games = [
    game(5, "1", "4", 20, 10),
    game(6, "2", "3", 20, 10),
    game(7, "2", "3", 10, 20),
    matchup,
    game(9, "1", "4", 10, 20),
    { ...game(5, "2", "4", 10, 20), isExhibition: true },
  ];
  assert.deepEqual(gamePreviewRecords(matchup, games, conf, 6), { "1": "1-0, 0-0 American", "2": "1-0, 1-0 American" });
  assert.deepEqual(gamePreviewRecords(matchup, games, conf, 8), { "1": "1-0, 0-0 American", "2": "1-1, 1-1 American" });
  assert.deepEqual(gamePreviewRecords(matchup, games, conf, 0), { "1": "0-0, 0-0 American", "2": "0-0, 0-0 American" });
});
