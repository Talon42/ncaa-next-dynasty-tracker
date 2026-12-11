import test from "node:test";
import assert from "node:assert/strict";
import { deepestPostseasonResult } from "../src/features/coaches/coachPostseasonResult.js";

const game = (bowlName, week, outcome) => ({ bowlName, week, outcome });

test("coach popup keeps the deepest completed playoff game even if it was a loss", () => {
  const championship = game("CFP - National Championship", 22, "L");
  assert.equal(deepestPostseasonResult([
    game("CFP - Round 1", 18, "W"), championship, game("Fiesta Bowl", 21, "W"),
  ]), championship);
});

test("coach popup favors a completed playoff round over ordinary bowls and skips future games", () => {
  const quarterfinal = game("Cotton Bowl", 19, "W");
  assert.equal(deepestPostseasonResult([
    game("CFP - National Championship", 22, ""),
    game("ReliaQuest Bowl", 21, "L"),
    quarterfinal,
  ]), quarterfinal);
});

test("coach popup keeps a regular bowl result or nothing when no result is recorded", () => {
  const bowl = game("ReliaQuest Bowl", 20, "L");
  assert.equal(deepestPostseasonResult([bowl]), bowl);
  assert.equal(deepestPostseasonResult([game("ReliaQuest Bowl", 20, "")]), null);
});
