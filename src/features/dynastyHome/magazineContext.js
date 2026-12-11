import { declaresNationalChampion, findMagazineChampionshipFinal } from "../../domain/games/magazineChampionship.js";
import { hasSeasonGameResult, isAssignedMatchup } from "../../domain/games/gameResults.js";
import { isNationalChampionshipBowl } from "../../domain/games/postseasonMeta.js";
import { formatTeamRecord } from "./weeklyEdition.js";

const normalize = (value) => String(value ?? "").toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const mentions = (text, label) => label?.length >= 3 && ` ${text} `.includes(` ${label} `);
const unique = (rows) => rows.length === 1 ? rows[0] : null;
const previewCue = /\b(?:upcoming|prepares?|preparing|looks? forward|anticipat\w*|match\s?up|showdown|battle between|face off|takes? on|set to face|concentrate on|come away with|will (?:face|play)|itchin for the fight)\b/;
const resultCue = /\b(?:win|wins|won|loss|loses?|lost|fell|falls?|upset|defeat\w*|beats?|beaten|stuns?|surviv\w*|knocked off|sneaks? past|slips? past|holds? off|comes? out on top|storms? back|put away|outplays?|thrashing|victory|crowned|rolls? past|finishes? off|inches? past|sends? .+ with a loss)\b/;
const resultOnlyCue = /\b(?:won|loss|lost|fell|defeat(?:ed|ing)|beaten|knocked off|came out on top|storms? back|outplays?|thrashing|crowned|finishes? off|inches? past)\b/;

export function magazineAwardNames(rows) {
  return [...new Set(["Heisman Memorial Trophy", ...rows.map(({ awardName }) => awardName).filter(Boolean)])];
}

export function buildMagazineTeamAliases(teams) {
  const owners = new Map();
  for (const { tgid, tdna, tmna, tmab } of teams) {
    for (const label of [tdna, tmna, tmab].map(normalize).filter((value) => value.length >= 3)) {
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

export function getMagazineContext(cover, { games, teamAliases, awardNames }) {
  if (!cover) return {};
  const { teamId, week, featuredPlayer } = cover;
  const story = `${cover.headline ?? ""} ${cover.summary ?? ""}`;
  const text = normalize(story);
  const award = unique(awardNames.filter((name) => {
    const label = normalize(name);
    const short = label.replace(/ (?:award|trophy)$/, "");
    return mentions(text, label) || mentions(text, short) ||
      (label === "heisman memorial trophy" && mentions(text, "heisman"));
  }));
  const teamGames = games.filter((game) => isAssignedMatchup(game) && !game.isExhibition &&
    (String(game.homeTgid) === teamId || String(game.awayTgid) === teamId));
  const titleGame = /\b(?:national champ(?:ion(?:ship)?s?)?|title game)\b/.test(text);
  const aroundEdition = teamGames.filter((game) => Math.abs(game.week - week) <= 1 ||
    (titleGame && game.week === week - 2 && isNationalChampionshipBowl(game.bowlName)));
  const opponentId = (game) => String(String(game.homeTgid) === teamId ? game.awayTgid : game.homeTgid);
  const saved = cover.game;
  if (saved && saved.week <= week) {
    const linked = unique(aroundEdition.filter((game) => game.week === saved.week &&
      String(game.awayTgid) === saved.awayTeamId && String(game.homeTgid) === saved.homeTeamId));
    return { award, game: { ...saved, final: true, label: saved.label ?? linked?.bowlName } };
  }

  const championship = findMagazineChampionshipFinal(cover, teamGames);
  if (championship) {
    return { award, game: {
      week: championship.week, awayTeamId: String(championship.awayTgid), homeTeamId: String(championship.homeTgid),
      awayScore: championship.awayScore, homeScore: championship.homeScore, label: "National Championship", final: true,
    } };
  }

  if (declaresNationalChampion(cover.summary)) return { award };

  // Prefer explicit opponent or bowl clues. A generic reference to the team alone
  // should not turn a poll, award, or season outlook into a random game.
  const tags = [...teamAliases].flatMap(([id, aliases]) => id === teamId ? [] :
    aliases.filter((alias) => mentions(text, alias)));
  const exactTags = tags.filter((tag) => !tags.some((other) => other !== tag && mentions(other, tag)));
  const namedOpponent = (game) => (teamAliases.get(opponentId(game)) ?? []).some((tag) => exactTags.includes(tag));
  const namedEvent = ({ bowlName }) => {
    const name = normalize(bowlName);
    const short = name.endsWith(" bowl") ? name.split(" ").slice(-2).join(" ") : "";
    return mentions(text, name) || mentions(text, short) || (titleGame && isNationalChampionshipBowl(bowlName));
  };
  const namedEvents = aroundEdition.filter(namedEvent);
  const specificallyNamed = namedEvents.length ? namedEvents.filter((game) => !exactTags.length || namedOpponent(game))
    : aroundEdition.filter(namedOpponent);
  const hasSpecificClue = exactTags.length > 0 || namedEvents.length > 0;
  const scores = [...story.matchAll(/\b(\d{1,3})\s*[-–—]\s*(\d{1,3})\b/g)]
    .map(([, a, b]) => [Math.min(+a, +b), Math.max(+a, +b)]);
  const talksAboutResults = resultCue.test(text);
  const isPreview = previewCue.test(text) && !resultOnlyCue.test(text);
  const isTeamStory = !award && !featuredPlayer;
  const genericResult = isTeamStory && talksAboutResults && !/\b(?:polls?|rankings?|standings)\b/.test(text);
  let game;
  let final = false;
  if (!isPreview && (hasSpecificClue || genericResult)) {
    const finals = (hasSpecificClue ? specificallyNamed : aroundEdition.filter((item) => item.week < week))
      .filter((item) => item.week <= week && hasSeasonGameResult(item));
    const scored = finals.filter(({ awayScore, homeScore }) => scores.some(([lo, hi]) =>
      lo === Math.min(awayScore, homeScore) && hi === Math.max(awayScore, homeScore)));
    game = scores.length ? unique(scored) : talksAboutResults
      ? (finals.some((item) => item.week < week) ? unique(finals.filter((item) => item.week < week)) : unique(finals))
      : null;
    final = Boolean(game);
  }
  if (!game && (isPreview || (!talksAboutResults && specificallyNamed.some(namedEvent)))) {
    const scheduled = (hasSpecificClue ? specificallyNamed : isTeamStory ? aroundEdition : [])
      .filter((item) => item.week >= week);
    game = unique(scheduled);
  }
  if (game) {
    return { award, game: {
      week: game.week, awayTeamId: String(game.awayTgid), homeTeamId: String(game.homeTgid),
      awayScore: final ? game.awayScore : null, homeScore: final ? game.homeScore : null,
      label: game.bowlName, kickoffMinutes: game.kickoffMinutes, final,
    } };
  }

  const knownResults = isTeamStory ? teamGames.filter((item) => item.week <= week && hasSeasonGameResult(item)) : [];
  return { award, record: knownResults.length ? formatTeamRecord(knownResults, teamId) : null };
}
