import assert from "node:assert/strict";
import test from "node:test";
import { buildWeeklyEdition, getEditionWeeks, selectEditionPoll } from "../src/features/dynastyHome/weeklyEdition.js";

const game = (week, awayTgid, homeTgid, awayScore, homeScore, extra = {}) =>
  ({ week, awayTgid, homeTgid, awayScore, homeScore, ...extra });
const games = [
  game(7, "4", "1", 31, 10), game(5, "1", "2", 21, 7), game(5, "3", "4", 21, 24),
  game(6, "3", "2", null, null), game(6, "9", "511", null, null), game(9, "5", "6", 1, 0, { isExhibition: true }),
];
const covers = { 0: { headline: "Preseason cover" }, 6: { headline: "Week 6 cover" } };
const edition = (overrides = {}) => buildWeeklyEdition({ games, covers, week: 6, userTeamIds: ["1"], pollRanks: new Map([["4", 25], ["2", 14]]), ...overrides });

test("current bye distinguishes last week's results and upcoming matchups", () => {
  const { cover, teams: [team], finalsWeek, leagueFinals, leagueMatchups } = edition();
  assert.equal(cover.headline, "Week 6 cover");
  assert.deepEqual(team.current, []);
  assert.equal(team.last.week, 5);
  assert.equal(team.upcoming[0].week, 7);
  assert.equal(team.record, "1-0");
  assert.equal(finalsWeek, 5);
  assert.deepEqual(leagueFinals, [games[1], games[2]]);
  assert.deepEqual(leagueMatchups, [games[3]]);
});

test("past edition does not substitute a cover or leak later results into the team's record", () => {
  const result = edition({ week: 5, isHistorical: true });
  assert.equal(result.cover, null);
  assert.equal(result.teams[0].record, "1-0");
  assert.equal(result.finalsWeek, 5);
  assert.deepEqual(result.teams[0].current, [games[1]]);
  assert.equal(result.teams[0].last, games[1]);
  assert.deepEqual(result.teams[0].upcoming, [games[0]]);
  assert.deepEqual(getEditionWeeks({ games, covers, throughWeek: 6 }), [6, 5, 0]);
});

test("preseason with games in slot zero shows the opener, not its later result", () => {
  const result = edition({ week: 0, isHistorical: true, isPreseason: true,
    games: [game(0, "2", "1", 10, 14), ...games] });
  assert.equal(result.teams[0].record, "0-0");
  assert.deepEqual(result.teams[0].current, []);
  assert.equal(result.teams[0].upcoming[0].week, 0);
});


test("Top 25 includes either ranked side, excludes unranked games and unavailable polls", () => {
  const extra = [
    game(5, "99", "98", 17, 14),
    game(5, "24", "4", 40, 10),
    game(5, "23", "22", 17, 14),
  ];
  const options = { week: 5, isHistorical: true, games: [...games, ...extra] };
  const ranked = edition({ ...options, pollRanks: new Map([["99", 26], ["24", 23], ["4", 25], ["2", 14]]) });
  assert.deepEqual(ranked.leagueFinals, [games[1], extra[1], games[2]]);
  assert.deepEqual(edition({ ...options, pollRanks: new Map() }).leagueFinals, []);
});

test("team schedule includes an unfinished game in the selected week, then follows calendar order", () => {
  const today = game(6, "2", "1", null, null);
  const later = game(8, "1", "3", null, null);
  const result = edition({ games: [...games, later, today] });
  assert.deepEqual(result.teams[0].upcoming, [today, games[0], later]);
});

test("Top 25 uses the selected week's Coaches poll and the newest later poll only when needed", () => {
  const week5 = { week: 5, coaches: [{ teamId: "2", rank: 20 }] };
  const week6 = { week: 6, coaches: [{ teamId: "2", rank: 12 }] };
  const week9 = { week: 9, coaches: [{ teamId: "4", rank: 11 }] };
  const season = { ...week9, editions: { 5: week5, 6: week6, 9: week9 } };
  assert.deepEqual(getEditionWeeks({ games: [], covers: {}, throughWeek: 7, pollEditions: season.editions }), [7, 6, 5]);
  const historicalEdition = (week, defaults = {}) => {
    const poll = selectEditionPoll(season, week);
    const pollRanks = new Map(poll.coaches.map(({ teamId, rank }) => [teamId, rank]));
    return edition({ week, isHistorical: true, pollRanks, ...defaults });
  };
  assert.equal(selectEditionPoll(season, 5), week5);
  assert.equal(selectEditionPoll(season, 4), week9); // Latest later, not nearest later.
  assert.deepEqual(historicalEdition(5).leagueFinals, [games[1]]);
  assert.deepEqual(historicalEdition(4, { games: games.map((g) => g.week === 5 ? { ...g, week: 4 } : g) }).leagueFinals,
    [{ ...games[2], week: 4 }]);
});
