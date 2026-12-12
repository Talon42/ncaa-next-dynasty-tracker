import assert from "node:assert/strict";
import test from "node:test";
import { groupSchoolAwards } from "../src/features/dynastyHome/schoolAwardData.js";

test("school awards group real distinctions by same-season player identity without pride stickers", () => {
  const roster = [
    { playerUid: "a", tgid: "51", pgid: 3, prideStickers: 25 },
    { playerUid: "b", tgid: "51", pgid: 4, prideStickers: 40 },
    { playerUid: "c", tgid: "76", pgid: 5 },
    { playerUid: "d", tgid: "65", pgid: 3 },
  ];
  const awards = [
    { playerUid: "a", awardName: "Heisman Trophy" },
    { playerUid: "b", awardName: "Pride Stickers" },
    { playerUid: "c", awardName: "Thorpe Award" },
    { playerUid: "d", awardName: "Bednarik Award" },
    { playerUid: "old", pgid: 3, awardName: "Stale award" },
  ];
  const honors = [
    { playerUid: "a", cgid: 15, ttyp: 0 },
    { playerUid: "a", cgid: 15, ttyp: 0 },
    { playerUid: "a", cgid: 1, ttyp: 1 },
    { playerUid: "b", cgid: 15, ttyp: 2 },
  ];
  const result = groupSchoolAwards({ roster, teamIds: new Set(["51", "76"]), awards, honors });
  assert.deepEqual(result.get("51").map(({ player, honors }) => [player.playerUid, honors.map(({ label }) => label)]), [
    ["a", ["Heisman Trophy", "First-Team All-American", "Second-Team All-Conference (Big Ten)"]],
    ["b", ["Freshman All-American"]],
  ]);
  assert.equal(result.get("76")[0].honors[0].awardName, "Thorpe Award");
  assert.equal(result.get("51")[0].honors[2].conferenceId, "1");
  assert.equal(result.has("65"), false);
});
