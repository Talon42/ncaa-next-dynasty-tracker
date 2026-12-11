import assert from "node:assert/strict";
import test from "node:test";
import { kickoffMinutesFromSave, formatKickoffTime } from "../src/domain/games/kickoffTime.js";

test("kickoff clocks interpret save minutes without guessing an offset or wrapping unknown codes", () => {
  assert.equal(kickoffMinutesFromSave("930"), 930);
  assert.deepEqual(formatKickoffTime(930), { label: "3:30 PM", dateTime: "15:30" });
  assert.deepEqual(formatKickoffTime(720), { label: "12:00 PM", dateTime: "12:00" });
  assert.deepEqual(formatKickoffTime(0), { label: "12:00 AM", dateTime: "00:00" });
  for (const value of [null, undefined, "", true, "3:30 PM", 930.5, -1, 1440, 2610, 65535]) {
    assert.equal(kickoffMinutesFromSave(value), null, String(value));
    assert.equal(formatKickoffTime(value), null, String(value));
  }
});
