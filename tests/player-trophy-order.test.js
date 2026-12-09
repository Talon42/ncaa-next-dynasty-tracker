import test from "node:test";
import assert from "node:assert/strict";
import { orderPlayerTrophyBadges } from "../src/features/players/playerTrophyOrder.js";

test("player trophy badges follow showcase order and group seasons oldest first", () => {
  const input = [
    { key: "heisman-2024", type: "heisman", groupKey: "6", seasonYear: 2024 },
    { key: "award-b-2022", type: "award", groupKey: "11", seasonYear: 2022 },
    { key: "national-aa-2020", type: "nationalAllAmerican", groupKey: "15|0", seasonYear: 2020 },
    { key: "captain-2019", type: "captain", seasonYear: 2019 },
    { key: "conference-aa-2021", type: "conferenceHonor", groupKey: "5|0", seasonYear: 2021 },
    { key: "pride-2018", type: "prideSticker", seasonYear: 2018 },
    { key: "award-a-2023", type: "award", groupKey: "2", seasonYear: 2023 },
    { key: "conference-aa-2018", type: "conferenceHonor", groupKey: "5|0", seasonYear: 2018 },
    { key: "award-b-2019", type: "award", groupKey: "11", seasonYear: 2019 },
    { key: "heisman-2020", type: "heisman", groupKey: "6", seasonYear: 2020 },
  ];

  assert.deepEqual(
    orderPlayerTrophyBadges(input).map(({ key }) => key),
    [
      "pride-2018",
      "captain-2019",
      "conference-aa-2018",
      "conference-aa-2021",
      "national-aa-2020",
      "award-a-2023",
      "award-b-2019",
      "award-b-2022",
      "heisman-2020",
      "heisman-2024",
    ],
  );
  assert.deepEqual(input.map(({ key }) => key), [
    "heisman-2024",
    "award-b-2022",
    "national-aa-2020",
    "captain-2019",
    "conference-aa-2021",
    "pride-2018",
    "award-a-2023",
    "conference-aa-2018",
    "award-b-2019",
    "heisman-2020",
  ]);
});
