import test from "node:test";
import assert from "node:assert/strict";
import {
  getCfpRound,
  getDynastyPostseasonEventGroup,
  getDynastyPostseasonWeekLabel,
  getScheduledPostseasonEvents,
} from "../src/domain/games/postseasonMeta.js";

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
