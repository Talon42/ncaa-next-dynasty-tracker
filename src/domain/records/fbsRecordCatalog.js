import { recordMetrics } from "./playerRecords.js";

export const FBS_RECORD_SOURCE = "https://s3.amazonaws.com/fs.ncaa.org/Docs/stats/football_records/FBS.pdf";
export const FBS_RECORD_EDITION = "2026";
const player = (name, school, date, opponent) => ({ name, school, date, opponent });
const team = (school, date, opponent) => ({ school, date, opponent });
const seed = (metric, value, page, ...holders) => ({ metric, value, page, holders });

const season = [
  seed("passYds", 5967, 7, player("Bailey Zappe", "Western Kentucky", "2021")),
  seed("passTd", 62, 8, player("Bailey Zappe", "Western Kentucky", "2021")),
  seed("rushYds", 2628, 3, player("Barry Sanders", "Oklahoma State", "1988")),
  seed("rushTd", 37, 5, player("Barry Sanders", "Oklahoma State", "1988")),
  seed("recvCat", 158, 13, player("Zay Jones", "East Carolina", "2016")),
  seed("recvYds", 2060, 14, player("Trevor Insley", "Nevada", "1999")),
  seed("recvTd", 27, 15, player("Troy Edwards", "Louisiana Tech", "1998")),
  seed("defTkl", 193, 18, player("Lawrence Flugence", "Texas Tech", "2002")),
  seed("defTfl", 34.5, 18, player("Will Anderson Jr.", "Alabama", "2021")),
  seed("defSack", 24, 18, player("Terrell Suggs", "Arizona State", "2002")),
  seed("defInt", 15, 19, player("Harry Agganis", "Boston University", "1949")),
  seed("defFF", 10, 18, player("Elvis Dumervil", "Louisville", "2005")),
  seed("fgm", 31, 22, player("Billy Bennett", "Georgia", "2003")),
  seed("krYds", 1606, 20, player("Isaiah Burse", "Fresno State", "2011")),
  seed("prYds", 791, 20, player("Lee Nalley", "Vanderbilt", "1948")),
];

const career = [
  seed("passYds", 19217, 7, player("Case Keenum", "Houston", "2007–11")),
  seed("passTd", 155, 9, player("Case Keenum", "Houston", "2007–11"),
    player("Dillon Gabriel", "UCF, Oklahoma, Oregon", "2019–24")),
  seed("rushYds", 6405, 3, player("Donnel Pumphrey", "San Diego State", "2013–16")),
  seed("rushTd", 88, 5, player("Keenan Reynolds", "Navy", "2012–15")),
  seed("recvCat", 399, 13, player("Zay Jones", "East Carolina", "2013–16")),
  seed("recvYds", 5285, 14, player("Corey Davis", "Western Michigan", "2013–16")),
  seed("recvTd", 60, 15, player("Jarett Dillard", "Rice", "2005–08")),
  seed("defTkl", 577, 18, player("Carlton Martial", "Troy", "2018–22")),
  seed("defTfl", 75, 18, player("Jason Babin", "Western Michigan", "2000–03"),
    player("Khalil Mack", "Buffalo", "2010–13")),
  seed("defSack", 45, 18, player("Jaylon Ferguson", "Louisiana Tech", "2015–18")),
  seed("defInt", 29, 19, player("Al Brosky", "Illinois", "1950–52")),
  seed("defFF", 17, 18, player("Red Murdock", "Buffalo", "2022–25")),
  seed("fgm", 97, 22, player("Christopher Dunn", "NC State", "2018–22")),
  seed("krYds", 3615, 20, player("Troy Stoudermire", "Minnesota", "2009–12")),
  seed("prYds", 1761, 20, player("Wes Welker", "Texas Tech", "2000–03")),
];

const game = [
  seed("passYds", 734, 7, player("Connor Halliday", "Washington State", "2014-10-04", "California"),
    player("Patrick Mahomes", "Texas Tech", "2016-10-22", "Oklahoma")),
  seed("passComp", 58, 7, player("Andy Schmitt", "Eastern Michigan", "2008-11-28", "Central Michigan"),
    player("Connor Halliday", "Washington State", "2013-10-19", "Oregon")),
  seed("passAtt", 89, 7, player("Connor Halliday", "Washington State", "2013-10-19", "Oregon")),
  seed("passTd", 11, 8, player("David Klingler", "Houston", "1990-11-17", "Eastern Washington")),
  seed("rushYds", 427, 3, player("Samaje Perine", "Oklahoma", "2014-11-22", "Kansas")),
  seed("rushAtt", 58, 2, player("Tony Sands", "Kansas", "1991-11-23", "Missouri")),
  seed("rushTd", 8, 5, player("Howard Griffith", "Illinois", "1990-09-22", "Southern Illinois"),
    player("Jaret Patterson", "Buffalo", "2020-11-28", "Kent State")),
  seed("recvCat", 23, 13, player("Randy Gatewood", "UNLV", "1994-09-17", "Idaho"),
    player("Tyler Jones", "Eastern Michigan", "2008-11-28", "Central Michigan")),
  seed("recvYds", 405, 14, player("Troy Edwards", "Louisiana Tech", "1998-08-29", "Nebraska")),
  seed("recvTd", 7, 15, player("Rashaun Woods", "Oklahoma State", "2003-09-20", "SMU")),
  seed("defTkl", 28, 18, player("Kenneth Murray", "Oklahoma", "2018-09-22", "Army")),
  seed("defTfl", 8, 18, player("Nate Irving", "NC State", "2010-11-13", "Wake Forest"),
    player("Khaleke Hudson", "Michigan", "2017-11-04", "Minnesota")),
  seed("defSack", 6, 18, player("Elvis Dumervil", "Louisville", "2005-09-04", "Kentucky"),
    player("Ameer Ismail", "Western Michigan", "2006-10-21", "Ball State"),
    player("Ivan Pace Jr.", "Miami (OH)", "2019-11-20", "Akron")),
  seed("defInt", 5, 19, player("Lee Cook", "Oklahoma State", "1942-11-28", "Detroit"),
    player("Walt Pastuszak", "Brown", "1949-10-08", "Rhode Island"),
    player("Byron Beaver", "Houston", "1962-09-22", "Baylor"),
    player("Dan Rebsch", "Miami (OH)", "1972-11-04", "Western Michigan")),
  seed("defFF", 4, 18, player("Nordly Capi", "Colorado State", "2011-09-03", "New Mexico")),
  seed("fgm", 7, 22, player("Mike Prindle", "Western Michigan", "1984-09-29", "Marshall"),
    player("Dale Klein", "Nebraska", "1985-10-19", "Missouri")),
  seed("krYds", 319, 20, player("Leonard Johnson", "Iowa State", "2008-11-01", "Oklahoma State")),
  seed("prYds", 277, 20, player("Antonio Perkins", "Oklahoma", "2003-09-20", "UCLA")),
  seed("gamePoints", 103, 27, team("Wyoming", "1949-11-05", "Northern Colorado")),
  seed("gameCombined", 146, 27, team("Texas A&M", "2018-11-24", "LSU")),
  seed("gameTeamYds", 1021, 27, team("Houston", "1989-10-21", "SMU")),
  seed("gameTeamPass", 771, 26, team("Houston", "1989-10-21", "SMU")),
  seed("gameTeamRush", 768, 26, team("Oklahoma", "1988-10-15", "Kansas State")),
];

const teamSeason = [
  seed("teamWins", 16, 36, team("Indiana", "2025")),
  seed("teamPoints", 726, 32, team("LSU", "2019")),
  seed("teamYds", 8526, 32, team("LSU", "2019")),
  seed("teamPassYds", 6301, 31, team("Houston", "2011")),
];

const definitions = new Map([
  ...recordMetrics.map(([key, label, group]) => [key, { label, group }]),
  ["passComp", { label: "Pass completions", group: "Offense" }],
  ["passAtt", { label: "Pass attempts", group: "Offense" }],
  ["rushAtt", { label: "Rushing attempts", group: "Offense" }],
  ["gamePoints", { label: "Points by one team", group: "Matchup" }],
  ["gameCombined", { label: "Combined points", group: "Matchup" }],
  ["gameTeamYds", { label: "Total yards by one team", group: "Matchup" }],
  ["gameTeamPass", { label: "Passing yards by one team", group: "Matchup" }],
  ["gameTeamRush", { label: "Rushing yards by one team", group: "Matchup" }],
  ["teamWins", { label: "Wins in a season", group: "Results" }],
  ["teamPoints", { label: "Points in a season", group: "Scoring" }],
  ["teamYds", { label: "Total offensive yards", group: "Offense" }],
  ["teamPassYds", { label: "Team passing yards", group: "Offense" }],
]);

export const comparableGameMetrics = new Set(["passYds", "passAtt", "passComp", "rushYds", "rushAtt", "recvYds", "recvCat", "gamePoints", "gameCombined"]);

export const fbsRecords = Object.entries({ fbsSeason: season, fbsCareer: career, fbsGame: game, fbsTeam: teamSeason })
  .flatMap(([scope, rows]) => rows.map((row) => ({
    ...row, ...definitions.get(row.metric), scope, key: `${scope}:${row.metric}`,
    comparable: scope !== "fbsGame" || comparableGameMetrics.has(row.metric),
  })));

export const fbsSeedsByKey = new Map(fbsRecords.map((row) => [row.key, row]));
export const recordMetricLabel = (metric) => definitions.get(metric)?.label ?? metric;
