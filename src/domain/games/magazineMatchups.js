import { declaresNationalChampion, findMagazineChampionshipFinal } from "./magazineChampionship.js";
import { hasSeasonGameResult, isAssignedMatchup } from "./gameResults.js";
import { isNationalChampionshipBowl } from "./postseasonMeta.js";

export const normalizeMagazineText = (value) => String(value ?? "").toLowerCase()
  .replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim();
export const containsMagazineLabel = (text, label) => Boolean(label) && ` ${text} `.includes(` ${label} `);
const unique = (rows) => rows.length === 1 ? rows[0] : null;

const futureCue = /\b(?:upcoming|prepares?|preparing|looks? forward|anticipat\w*|set to (?:face|play)|concentrate on|come away with|will (?:face|play|host|travel)|next (?:game|matchup|week)|chance to (?:beat|win)|(?:hopes?|aims?|seeks?) to (?:beat|defeat|win|upset))\b/;
const contestCue = /\b(?:match\s?up|showdown|battle between|face off|takes? on|rivalry game|vs|versus|title game)\b/;
const outcomeCue = /\b(?:win|wins|won|loss|loses?|lost|fell|falls?|upset|defeat\w*|beats?|beaten|stuns?|surviv\w*|knocked off|sneaks? past|slips? past|holds? off|comes? out on top|storms? back|put away|outplays?|thrashing|victory|crowned|rolls? past|finishes? off|inches? past|opener|came out on top)\b/;
// A recent opponent plus retrospective contest wording is stronger evidence
// than a season descriptor such as "undefeated."
const postgameCue = /\b(?:after|following) (?:\w+ ){0,4}(?:scare|close call|nail biter|near upset|narrow escape|close game) (?:against|from|with|by|at)\b/;
const seasonCue = /\b(?:polls?|rankings?|standings|heisman|award race|all american|undefeated|season outlook)\b/;

export function buildMagazineTeamAliases(teams) {
  const owners = new Map();
  for (const { tgid, tdna, tmna, tmab, tsna } of teams) {
    for (const label of [tdna, tmna, tmab, tsna].map(normalizeMagazineText).filter((value) => value.length >= 2)) {
      if (!owners.has(label)) owners.set(label, new Set());
      owners.get(label).add(String(tgid));
    }
  }
  const aliases = new Map();
  for (const [label, ids] of owners) {
    if (ids.size !== 1) continue;
    const [id] = ids;
    if (!aliases.has(id)) aliases.set(id, []);
    aliases.get(id).push(label);
  }
  return aliases;
}

export function magazineTeamGames(games, teamId) {
  const id = String(teamId);
  return games.filter((game) => isAssignedMatchup(game) && !game.isExhibition &&
    (String(game.homeTgid) === id || String(game.awayTgid) === id));
}

// One resolver for save decoding and older archived covers. Neither wording
// alone nor an unrelated nearby game is enough to pick a final.
export function findMagazineMatchup(cover, teamGames, teamAliases, { award } = {}) {
  const { teamId, week, featuredPlayer } = cover;
  const id = String(teamId);
  const story = `${cover.headline ?? ""} ${cover.summary ?? ""}`;
  const text = normalizeMagazineText(story);
  const titleGame = /\b(?:national champ(?:ion(?:ship)?s?)?|title game)\b/.test(text);
  const around = teamGames.filter((game) => Math.abs(game.week - week) <= 1 ||
    (titleGame && game.week === week - 2 && isNationalChampionshipBowl(game.bowlName)));

  const championship = findMagazineChampionshipFinal(cover, around);
  if (championship) return { game: championship, final: true, label: "National Championship" };
  if (declaresNationalChampion(cover.summary)) return null;

  // Short abbreviations such as ND count only when capitalized in the copy.
  const tokens = new Set(story.match(/\b[A-Z]{2}\b/g)?.map((token) => token.toLowerCase()) ?? []);
  const tags = [...teamAliases].flatMap(([owner, aliases]) => owner === id ? [] :
    aliases.filter((label) => label.length === 2 ? tokens.has(label) : containsMagazineLabel(text, label)));
  const exactTags = tags.filter((tag) => !tags.some((other) => other !== tag && containsMagazineLabel(other, tag)));
  const namesOpponent = (game) => {
    const opponentId = String(String(game.homeTgid) === id ? game.awayTgid : game.homeTgid);
    return (teamAliases.get(opponentId) ?? []).some((tag) => exactTags.includes(tag));
  };
  const namesEvent = ({ bowlName }) => {
    const name = normalizeMagazineText(bowlName);
    const short = name.endsWith(" bowl") ? name.split(" ").slice(-2).join(" ") : "";
    return containsMagazineLabel(text, name) || containsMagazineLabel(text, short) ||
      (titleGame && isNationalChampionshipBowl(bowlName));
  };
  const events = around.filter(namesEvent);
  const named = events.length ? events.filter((game) => !exactTags.length || namesOpponent(game)) : around.filter(namesOpponent);
  const hasSpecificClue = exactTags.length > 0 || events.length > 0;
  const seasonStory = Boolean(award) || seasonCue.test(text);
  // A parenthesized win–loss record isn't a box score.
  const scores = [...story.replace(/\(\s*\d+\s*[-–—]\s*\d+(?:\s*[-–—]\s*\d+)?\s*\)/g, " ")
    .matchAll(/\b(\d{1,3})\s*[-–—]\s*(\d{1,3})\b/g)]
    .map(([, a, b]) => [Math.min(+a, +b), Math.max(+a, +b)]);

  const isPreview = futureCue.test(text);
  const finals = named.filter((game) => game.week <= week && hasSeasonGameResult(game));
  if (scores.length) {
    const game = unique(finals.filter(({ awayScore, homeScore }) => scores.some(([low, high]) =>
      low === Math.min(awayScore, homeScore) && high === Math.max(awayScore, homeScore))));
    if (game && !isPreview) return { game, final: true };
    if (hasSpecificClue && !isPreview) return null;
  }

  const upcoming = (hasSpecificClue ? named : seasonStory || featuredPlayer ? [] : around)
    .filter((game) => game.week >= week);
  if (isPreview) {
    const game = unique(upcoming);
    return game ? { game, final: false } : null;
  }

  if (!scores.length) {
    const outcome = outcomeCue.test(text) || (exactTags.length > 0 && postgameCue.test(text)) || /\b(?:edges?|squeezes?|squeaks?|scrapes?|escapes?) (?:by|past|out)\b/.test(text);
    // A named pairing from the previous week provides temporal evidence even
    // when the editor's prose uses an unfamiliar verb (e.g. "squeezes by").
    // Same-week scores need a clear result rather than a generic game mention.
    const result = hasSpecificClue
      ? unique(finals.filter((game) => (outcome || game.week < week) && (!seasonStory || (outcome && namesOpponent(game)))))
      : !seasonStory && !featuredPlayer && outcome
        ? unique(around.filter((game) => game.week === week - 1 && hasSeasonGameResult(game)))
        : null;
    if (result) return { game: result, final: true };
  }

  if (!seasonStory && (events.length || contestCue.test(text))) {
    const game = unique(upcoming);
    return game ? { game, final: false } : null;
  }
  return null;
}
