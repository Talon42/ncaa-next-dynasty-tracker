import test from "node:test";
import assert from "node:assert/strict";
import { buildLoadedSaveStatus } from "../src/dynasty/dynastyStatus.js";

const seasonProgress = (week, regularSeasonWeeks = 17) => ({
  week,
  regularSeasonWeeks,
  dynastyPhase: { name: "season", mcsa: 3 },
});
const seasonResult = (game) => !game.isExhibition && game.homeTgid !== game.awayTgid &&
  game.homeTgid !== "511" && game.awayTgid !== "511" && game.homeScore != null && game.awayScore != null;

test("loaded save status labels evidenced preseason, regular, postseason and offseason states", () => {
  assert.equal(buildLoadedSaveStatus({ ...seasonProgress(0), dynastyPhase: { name: "preseason", mcsa: 3 } }, 2026).label, "Preseason");
  assert.equal(buildLoadedSaveStatus(seasonProgress(6), 2026).label, "Week 6");
  assert.equal(buildLoadedSaveStatus(seasonProgress(24), 2026).label, "Postseason · Week 24");
  assert.equal(buildLoadedSaveStatus(seasonProgress(0), 2026).label, "Unknown phase");
  assert.equal(buildLoadedSaveStatus({ week: 24, dynastyPhase: { name: "offseason", mcsa: 8 } }, 2026).label, "Offseason");
  assert.equal(buildLoadedSaveStatus({ week: 24, recruitingWeek: 3, dynastyPhase: { name: "recruiting", mcsa: 10 } }, 2026).label, "Recruiting · Week 3");
  assert.equal(buildLoadedSaveStatus({ week: 0, dynastyPhase: { name: "unknown", mcsa: 99 } }, 2026).label, "Unknown phase");
});

test("user record counts only completed eligible results and retains through offseason", () => {
  const coaches = [{ tgid: 1, isUser: true }, { tgid: 2, isUser: false }];
  const teams = [{ tgid: 1, tdna: "Air Force" }];
  const games = [
    { homeTgid: 1, awayTgid: 3, homeScore: 28, awayScore: 14 },
    { homeTgid: 4, awayTgid: 1, homeScore: 24, awayScore: 10 },
    { homeTgid: 1, awayTgid: 5, homeScore: null, awayScore: null },
    { homeTgid: 1, awayTgid: 245, homeScore: 7, awayScore: 14, isExhibition: true },
    { homeTgid: 1, awayTgid: 1, homeScore: 9, awayScore: 3 },
    { homeTgid: 1, awayTgid: 6, homeScore: 14, awayScore: 14 },
  ];
  const regular = buildLoadedSaveStatus(seasonProgress(17), 2026, { coaches, teams, games, isEligibleGame: seasonResult });
  assert.equal(regular.teamName, "Air Force");
  assert.deepEqual(regular.userTeamIds, ["1"]);
  assert.equal(regular.record, "1-1");
  const offseason = buildLoadedSaveStatus({ week: 24, dynastyPhase: { name: "offseason", mcsa: 8 } }, 2026, { previous: regular });
  assert.equal(offseason.record, "1-1");
  assert.equal(offseason.teamName, "Air Force");
  const nextPreseason = buildLoadedSaveStatus({ ...seasonProgress(0), dynastyPhase: { name: "preseason", mcsa: 3 } }, 2027,
    { coaches, teams, games: [], isEligibleGame: seasonResult });
  assert.equal(nextPreseason.record, "0-0");
  assert.equal(nextPreseason.seasonYear, 2027);
});
