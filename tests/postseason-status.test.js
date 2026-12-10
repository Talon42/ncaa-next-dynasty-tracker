import test from "node:test";
import assert from "node:assert/strict";
import {
  getCfpRound,
  getDynastyPostseasonEventGroup,
  getDynastyPostseasonWeekLabel,
  getScheduledPostseasonEvents,
} from "../src/domain/games/postseasonMeta.js";
import { hasSeasonGameResult, isSeniorBowlTeam, withBowlMetadata } from "../src/domain/games/gameResults.js";
import { buildLoadedSaveStatus } from "../src/dynasty/dynastyStatus.js";

test("postseason labels use names joined to the current schedule week, independent of week assumptions", () => {
  assert.equal(getDynastyPostseasonWeekLabel({
    week: 34,
    regularSeasonWeeks: 33,
    events: [{ week: 34, sgnm: 8, name: "CFP - Round 1" }],
  }), "CFP First Round");
  assert.equal(getDynastyPostseasonWeekLabel({
    week: 15,
    regularSeasonWeeks: 16,
    events: [
      { week: 15, sgnm: 0, name: "CUSA Championship" },
      { week: 15, sgnm: 1, name: "B1G Championship" },
    ],
  }), "Conference Championships");
  assert.equal(getDynastyPostseasonWeekLabel({
    week: 22,
    regularSeasonWeeks: 16,
    events: [
      { week: 22, sgnm: 0, name: "Pop-Tarts Bowl" },
      { week: 22, sgnm: 1, name: "CFP - Round 1" },
    ],
  }), "CFP First Round & Bowl Games");
});

test("postseason fallback and named rounds avoid assuming classic bowl weeks", () => {
  assert.equal(getDynastyPostseasonWeekLabel({ week: 25, regularSeasonWeeks: 16, events: [] }), "Postseason · Week 25");
  assert.equal(getDynastyPostseasonWeekLabel({ week: 16, regularSeasonWeeks: 16, events: [] }), null);
  assert.equal(getDynastyPostseasonWeekLabel({
    week: 20, regularSeasonWeeks: 16, events: [{ week: 20, sgnm: 2, name: "Mystery Showcase" }],
  }), "Postseason · Week 20");
  assert.equal(getDynastyPostseasonWeekLabel({
    week: 30, regularSeasonWeeks: 29, events: [{ week: 30, sgnm: 5, name: "CFP - Semifinals" }],
  }), "National Semifinals");
  assert.equal(getDynastyPostseasonWeekLabel({
    week: 19, regularSeasonWeeks: 16, events: [{ week: 19, sgnm: 1, name: "Orange Bowl" }],
  }), "Bowl Games");
  assert.equal(getDynastyPostseasonWeekLabel({
    week: 43, regularSeasonWeeks: 42, events: [{ week: 43, sgnm: 1, name: "Orange Bowl", bidx: 21 }],
  }), "National Quarterfinals");
  assert.equal(getDynastyPostseasonWeekLabel({
    week: 47, regularSeasonWeeks: 46, events: [{ week: 47, sgnm: 1, name: "Peach Bowl", bidx: 25 }],
  }), "National Semifinals");
  assert.equal(getCfpRound({ bowlName: "Orange Bowl", week: 19 }), "CFP - Quarterfinals");
  assert.equal(getDynastyPostseasonEventGroup("CFP - Round 2"), "CFP Round 2");
  assert.equal(getDynastyPostseasonEventGroup("Senior Bowl"), "Senior Bowl");
});

test("event lookup joins BOWL rows to assigned and unresolved SCHD slots by week and game ID", () => {
  const bowls = [
    { sewn: 24, sgnm: 127, bnme: "CFP - Round 2" },
    { sewn: "", sgnm: "", bnme: "Invalid Slot" },
    { sewn: 18, sgnm: 4, bnme: "CFP - Round 1", bidx: 17 },
    { sewn: 27, sgnm: 3, bnme: "CFP - Semifinals", bidx: 25 },
    { sewn: 27, sgnm: 9, bnme: "Mystery Showcase" },
  ];
  const schedule = [
    { SEWN: "18", SGNM: "4", GHTG: "511", GATG: "34" },
    { SEWN: "27", SGNM: "3", GHTG: "12", GATG: "21" },
    { SEWN: "", SGNM: "", GHTG: "511", GATG: "511" },
  ];
  assert.deepEqual(getScheduledPostseasonEvents(bowls, schedule), [
    { week: 18, sgnm: 4, name: "CFP - Round 1", bidx: 17 },
    { week: 27, sgnm: 3, name: "CFP - Semifinals", bidx: 25 },
  ]);
});

test("unplayed reserved-team Senior Bowl is found without BOWL metadata and keeps the season record", () => {
  const schedule = [{
    SEWN: "23", SGNM: "0", GATG: "245", GHTG: "246", GSTA: "0", GASC: "0", GHSC: "0",
  }];
  const events = getScheduledPostseasonEvents([], schedule, isSeniorBowlTeam);
  assert.deepEqual(events, [{ week: 23, sgnm: 0, name: "Senior Bowl", bidx: null }]);

  const coaches = [{ tgid: "51", isUser: true }];
  const teams = [{ tgid: "51", tdna: "Michigan" }];
  const games = Array.from({ length: 12 }, (_, index) => ({
    week: 22,
    homeTgid: "51",
    awayTgid: String(100 + index),
    homeScore: index === 11 ? 10 : 31,
    awayScore: index === 11 ? 24 : 7,
  }));
  const seniorBowl = withBowlMetadata({
    week: 23, sgnm: 0, homeTgid: "246", awayTgid: "245", homeScore: null, awayScore: null,
  }, new Map());
  assert.equal(seniorBowl.isExhibition, true);
  games.push(seniorBowl);
  const status = buildLoadedSaveStatus({
    week: 23,
    regularSeasonWeeks: 16,
    dynastyPhase: { name: "season", mcsa: 3, mpsa: 15 },
  }, 2028, { coaches, teams, games, postseasonEvents: events, isEligibleGame: hasSeasonGameResult });
  assert.equal(status.seasonYear, 2028);
  assert.equal(status.week, 23);
  assert.equal(status.label, "Senior Bowl");
  assert.equal(status.teamName, "Michigan");
  assert.equal(status.record, "11-1");
});

test("Senior Bowl recognition follows its schedule slot when the week shifts and deduplicates BOWL metadata", () => {
  const bowls = [{ SEWN: "31", SGNM: "4", BNME: "Senior Bowl", BIDX: "90" }];
  const schedule = [{ SEWN: "31", SGNM: "4", GATG: "245", GHTG: "246", GSTA: "1" }];
  const events = getScheduledPostseasonEvents(bowls, schedule, isSeniorBowlTeam);
  assert.equal(events.length, 1);
  assert.equal(events[0].name, "Senior Bowl");
  assert.equal(events[0].week, 31);
  assert.equal(getDynastyPostseasonWeekLabel({ week: 31, regularSeasonWeeks: 16, events }), "Senior Bowl");
});
