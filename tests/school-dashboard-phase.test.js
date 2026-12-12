import assert from "node:assert/strict";
import test from "node:test";
import {
  latestSchoolPostseasonWin,
  schoolDashboardPhase,
  schoolPostseasonGames,
  schoolScheduleGames,
  schoolScheduleWithByes,
  schoolRecruitingReplacesUpcoming,
  schoolCommitmentHighlights,
  seniorHeavyPositions,
} from "../src/features/dynastyHome/schoolDashboardPhase.js";

const bowl = { week: 18, bowlName: "Rose Bowl", homeTgid: "1", awayTgid: "2", homeScore: 40, awayScore: 30 };
const regular = { ...bowl, week: 6, bowlName: undefined };

test("school dashboard follows the edition or the loaded recruiting/offseason phase", () => {
  assert.equal(schoolDashboardPhase({ week: 6, games: [regular, bowl] }), "season");
  assert.equal(schoolDashboardPhase({ week: 20, games: [regular, bowl] }), "postseason");
  assert.equal(schoolDashboardPhase({ recruitingWeek: 3, week: 20, games: [regular, bowl] }), "recruiting");
  assert.equal(schoolDashboardPhase({ savePhase: "offseason", week: 20, games: [regular, bowl] }), "offseason");
});

test("historical editions preview upcoming bowls without treating the result as known", () => {
  assert.equal(schoolPostseasonGames([bowl], "1", 17).last, undefined);
  assert.equal(schoolPostseasonGames([bowl], "1", 17).next, bowl);
  assert.equal(schoolPostseasonGames([bowl], "1", 18).last, bowl);
  assert.deepEqual(schoolPostseasonGames([bowl], "3", 18).remaining, []);
});

test("the recruiting outlook uses only the school’s commitments through the selected week", () => {
  assert.deepEqual(schoolCommitmentHighlights({ commitmentWeeks: {
    2: [{ teamId: 1, prid: 9 }, { teamId: 2, prid: 8 }],
    4: [{ teamId: 1, prid: 7 }],
  } }, 3, "1").map(({ prid }) => prid), [9]);
  assert.equal(seniorHeavyPositions([
    { tgid: "1", position: 0, classYear: 3 },
    { tgid: "1", position: 0, classYear: 2 },
  ], "1")[0]?.senior, 1);
});

test("school schedule keeps played and upcoming games together without leaking future scores", () => {
  const weekZero = { ...regular, week: 0 };
  const exhibition = { ...bowl, week: 24, isExhibition: true };
  const away = { ...regular, week: 7, homeTgid: "3", awayTgid: "4" };
  assert.deepEqual(schoolScheduleGames([away, bowl, exhibition, regular], "1", 6, false),
    [{ game: regular, finished: true }, { game: bowl, finished: false }]);
  assert.deepEqual(schoolScheduleGames([weekZero], "1", 0, true), [{ game: weekZero, finished: false }]);
});


test("school postseason win keeps the most recent bowl or playoff win through offseason and excludes next preseason", () => {
  const firstRound = { ...bowl, week: 17, bowlName: "CFP - Round 1", homeScore: 22, awayScore: 31, homeTgid: "3", awayTgid: "1" };
  const lostFinal = { ...bowl, week: 22, bowlName: "National Championship", homeScore: 10, awayScore: 24 };
  const exhibition = { ...bowl, week: 23, bowlName: "Senior Bowl", isExhibition: true };
  const conferenceTitle = { ...bowl, week: 16, bowlName: "B1G Championship" };
  const unplayed = { ...bowl, week: 24, homeScore: null, awayScore: null };
  const games = [exhibition, lostFinal, conferenceTitle, firstRound, bowl, unplayed, regular];
  assert.equal(latestSchoolPostseasonWin(games, "1", 16, false), null);
  assert.equal(latestSchoolPostseasonWin(games, "1", 17, false), firstRound);
  assert.equal(latestSchoolPostseasonWin(games, "1", 24, false), bowl);
  assert.equal(latestSchoolPostseasonWin(games, "1", 24, true), null);
  assert.equal(latestSchoolPostseasonWin([], "1", 0, true), null);
});


test("school schedule shows league-evidenced byes but not idle weeks before a bowl", () => {
  const weekFive = { ...regular, week: 5, homeTgid: "4", awayTgid: "5" };
  const weekSeven = { ...weekFive, week: 7 };
  const weekZero = { ...weekFive, week: 0 };
  const unassigned = { ...weekFive, week: 4, homeTgid: "511" };
  const seasonGames = [regular, bowl, weekFive, weekSeven, weekZero, unassigned];
  const schedule = schoolScheduleGames(seasonGames, "1", 6, false);
  assert.deepEqual(schoolScheduleWithByes(schedule, seasonGames),
    [{ byeWeek: 5 }, { game: regular, finished: true }, { game: bowl, finished: false }]);
  assert.deepEqual(schoolScheduleWithByes([], seasonGames), []);
});

test("committed recruits replace scouting only once no postseason or offseason game is upcoming", () => {
  for (const phase of ["postseason", "offseason", "recruiting"]) {
    assert.equal(schoolRecruitingReplacesUpcoming({ phase, nextGame: null, isPreseason: false }), true);
    assert.equal(schoolRecruitingReplacesUpcoming({ phase, nextGame: bowl, isPreseason: false }), false);
  }
  assert.equal(schoolRecruitingReplacesUpcoming({ phase: "season", nextGame: null, isPreseason: false }), false);
  assert.equal(schoolRecruitingReplacesUpcoming({ phase: "offseason", nextGame: null, isPreseason: true }), false);
});
