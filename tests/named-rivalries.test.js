import assert from "node:assert/strict";
import test from "node:test";
import { getSpecialGameLabel } from "../src/domain/games/namedRivalries.js";

const names = new Map([["3", "Minnesota"], ["4", "Michigan"], ["5", "Michigan State"], ["6", "Ohio State"], ["7", "Penn State"]]);

test("named rivalry lookup uses school names, works both directions and doesn't assign generic labels", () => {
  assert.equal(getSpecialGameLabel({ homeTgid: 3, awayTgid: 4 }, names), "Battle for the Little Brown Jug");
  assert.equal(getSpecialGameLabel({ homeTgid: "4", awayTgid: "3" }, names), "Battle for the Little Brown Jug");
  assert.equal(getSpecialGameLabel({ homeTgid: "5", awayTgid: "4" }, names), "Battle for the Paul Bunyan Trophy");
  assert.equal(getSpecialGameLabel({ homeTgid: "6", awayTgid: "4" }, names), null);
  assert.equal(getSpecialGameLabel({ homeTgid: "7", awayTgid: "4" }, names), null);
  assert.equal(getSpecialGameLabel({ homeTgid: "7", awayTgid: "999" }, names), null);
  const unnamed = new Map([["1", "Southern Miss"], ["2", "Tulane"]]);
  assert.equal(getSpecialGameLabel({ homeTgid: "1", awayTgid: "2" }, unnamed), null);
});

test("a saved special-game name takes precedence over the rivalry lookup", () => {
  assert.equal(getSpecialGameLabel({ homeTgid: "4", awayTgid: "3", bowlName: "CFP - Round 1" }, names), "CFP - Round 1");
  assert.equal(getSpecialGameLabel({ homeTgid: "4", awayTgid: "3", bowlName: "Nat Championship" }, names), "National Championship");
});
