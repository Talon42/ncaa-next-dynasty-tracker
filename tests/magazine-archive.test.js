import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { decodeInjuryDuration, injuryDurationLabel } from "../src/domain/players/injuryDuration.js";
import { dynastySaveBytesToCsvFiles } from "../src/import/decoder/dynastySaveToCsvFiles.js";
import { mergeInjuryEditions, mergeMagazineEditions, mergePollSnapshot, nextInjurySnapshot } from "../src/import/magazineArchive.js";

import { selectEditionPoll } from "../src/features/dynastyHome/weeklyEdition.js";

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
    featuredPlayer: "Waymond Jordan", featuredPlayerId: 8673,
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
  const { game, featuredPlayer, featuredPlayerId, ...old } = full;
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
  assert.deepEqual(current.additionalInjuries.find(({ name }) => name === "Guerby Lambert"),
    { sourcePlayerId: 5820, name: "Guerby Lambert", teamId: "68", teamName: "Notre Dame", position: 5, jersey: 76, classYear: 2, overall: 84, weeksRemaining: 2 });
  assert.ok(current.additionalInjuries.every(({ overall }) => overall == null || overall < 85));
  const snapshot = nextInjurySnapshot(undefined, 2026, current);
  assert.equal(snapshot.additionalPlayers.length, current.additionalInjuries.length);
  assert.equal(nextInjurySnapshot(snapshot, 2026, { week: 5, notableInjuries: [] }), snapshot);
  const end = nextInjurySnapshot(snapshot, 2026, decodeProgress("05_seasoncomplete"));
  assert.deepEqual(end.players, []);
  assert.deepEqual(end.additionalPlayers, []);
  assert.equal(nextInjurySnapshot(undefined, 2026, { week: 6, notableInjuries: [] }).additionalPlayers, undefined);
  assert.equal(decode("01_preseason")[0].game, undefined);
});


test("injury countdown uses the editor lookup and flags verified season-ending injuries", () => {
  const player = (fixture, name) => decodeProgress(fixture).notableInjuries.find((row) => row.name === name);
  assert.equal(player("01_preseason", "Dezz Ricks").weeksRemaining, 7);
  assert.equal(player("02_week1", "Dezz Ricks").weeksRemaining, 6);
  assert.equal(player("03_week6", "Dezz Ricks").weeksRemaining, 1);
  const seasonEnding = player("03_week6", "Ethan O'Connor");
  assert.equal(seasonEnding.weeksRemaining, null);
  assert.equal(seasonEnding.returnStatus, "season");
  assert.equal(player("04_endseason", "Ethan O'Connor").returnStatus, "season");
});

test("TEAM AP, Coaches and Bowl polls archive real editions through protected imports and rollover", () => {
  const midseason = decodeProgress("03_week6");
  assert.deepEqual(midseason.dynastyPolls.ap.slice(0, 3), [
    { teamId: "70", rank: 1 }, { teamId: "30", rank: 2 }, { teamId: "102", rank: 3 },
  ]);
  assert.equal(midseason.dynastyPolls.ap.length, 25);
  assert.deepEqual(midseason.dynastyPolls.bowl, []);
  const postseason = decodeProgress("04_endseason");
  assert.equal(postseason.dynastyPolls.bowl.length, 25);
  assert.deepEqual(midseason.dynastyPolls.coaches.slice(0, 3), [
    { teamId: "70", rank: 1 }, { teamId: "30", rank: 2 }, { teamId: "102", rank: 3 },
  ]);
  const legacy = { 2026: { week: postseason.week, ap: postseason.dynastyPolls.ap, bowl: postseason.dynastyPolls.bowl } };
  assert.deepEqual(selectEditionPoll(legacy[2026], 6), legacy[2026]);
  const weekOne = decodeProgress("02_week1");
  assert.deepEqual(weekOne.dynastyPolls.coaches.slice(0, 3), [
    { teamId: "70", rank: 1 }, { teamId: "74", rank: 2 }, { teamId: "30", rank: 3 },
  ]);
  let archived = mergePollSnapshot(legacy, 2026, midseason, { preserve: true });
  archived = mergePollSnapshot(archived, 2026, weekOne, { preserve: true });
  assert.deepEqual(selectEditionPoll(archived[2026], 1), { week: 1, ...weekOne.dynastyPolls });
  assert.notDeepEqual(weekOne.dynastyPolls.ap, midseason.dynastyPolls.ap);
  assert.strictEqual(archived[2026].ap, legacy[2026].ap);
  assert.equal(archived[2026].week, postseason.week);
  assert.deepEqual(selectEditionPoll(archived[2026], 6), { week: 6, ...midseason.dynastyPolls });
  assert.deepEqual(selectEditionPoll(archived[2026], 5), legacy[2026]);
  assert.equal(selectEditionPoll(archived[2026], postseason.week + 1), null);
  const enriched = mergePollSnapshot(archived, 2026, postseason, { preserve: true });
  assert.strictEqual(enriched[2026].ap, legacy[2026].ap);
  assert.deepEqual(selectEditionPoll(enriched[2026], 7).coaches, postseason.dynastyPolls.coaches);
  assert.equal(mergePollSnapshot(enriched, 2026, { ...midseason, dynastyPolls: postseason.dynastyPolls },
    { preserve: true }), enriched);
  assert.equal(mergePollSnapshot(enriched, 2026, { ...midseason, dynastyPhase: { name: "recruiting" } }), enriched);
  const rollover = mergePollSnapshot(enriched, 2027, decodeProgress("09_newpreseason"));
  assert.equal(rollover[2026], enriched[2026]);
  assert.equal(selectEditionPoll(rollover[2027], 0).week, 0);
  assert.equal(selectEditionPoll(rollover[2027], 6), null);
});

test("weekly injury archives retain returning players, protect newer copies, and never infer skipped weeks", () => {
  const week1 = decodeProgress("02_week1");
  const week6 = decodeProgress("03_week6");
  const week1Snapshot = nextInjurySnapshot(undefined, 2026, week1);
  const archive = mergeInjuryEditions(undefined, 2026, week6, week1Snapshot);
  assert.equal(archive[2026][1], week1Snapshot);
  assert.equal(archive[2026][5], undefined);
  assert.equal(archive[2026][6].players.find(({ name }) => name === "Dezz Ricks").weeksRemaining, 1);
  assert.equal(archive[2026][1].players.find(({ name }) => name === "Dezz Ricks").weeksRemaining, 6);
  const empty = { ...week1, notableInjuries: [], additionalInjuries: [] };
  assert.equal(mergeInjuryEditions(archive, 2026, empty, null, { preserve: true }), archive);
  assert.deepEqual(mergeInjuryEditions(archive, 2026, empty)[2026][1].players, []);
  assert.equal(mergeInjuryEditions(archive, 2026, { ...empty, dynastyPhase: { name: "offseason" } }), archive);
  const preseason = mergeInjuryEditions(archive, 2027, decodeProgress("09_newpreseason"));
  assert.equal(preseason[2026], archive[2026]);
  assert.equal(preseason[2027][0].seasonYear, 2027);
});

test("a player-led national champion headline gets the title game's verified quarter scores", () => {
  const covers = decode("11_endseason");
  assert.equal(covers.find(({ week }) => week === 22).game, undefined);
  const cover = covers.find(({ week }) => week === 23);
  assert.equal(cover.featuredPlayer, "Sam Leavitt");
  assert.deepEqual(cover.game, {
    week: 22, awayTeamId: "30", homeTeamId: "45", awayScore: 28, homeScore: 34,
    label: "National Championship",
    periods: [{ period: 1, away: 0, home: 7 }, { period: 2, away: 14, home: 6 },
      { period: 3, away: 14, home: 0 }, { period: 4, away: 0, home: 15 }, { period: 5, away: 0, home: 6 }],
  });
});

test("Ant's injury duration boundaries and legacy archive labels stay distinct", () => {
  const label = (code) => injuryDurationLabel(decodeInjuryDuration(code));
  assert.deepEqual([1, 10, 11, 13, 14, 15, 34, 35, 253, 254, 255, 256].map(label),
    ["Will Return", "Will Return", "1 Quarter", "3 Quarters", "Out for Game", "1 Week", "1 Week", "2 Weeks",
      "12 Weeks", "Out for Season", "Out for Season", "No return date"]);
  assert.equal(injuryDurationLabel({ weeksRemaining: null }), "Out for Season");
  assert.equal(injuryDurationLabel({}), "No return date");
});
