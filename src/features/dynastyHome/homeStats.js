import { qualifiesForPlayerStats } from "../../domain/players/playerStatsUtils.js";

export const BOWL_POLL_FIRST_WEEK = 11;

export const LEADER_CATEGORIES = [
  { key: "passYds", title: "Passing yards" }, { key: "rushYds", title: "Rushing yards" },
  { key: "recvYds", title: "Receiving yards" }, { key: "defTkl", title: "Tackles" },
  { key: "defSack", title: "Sacks" }, { key: "defInt", title: "Interceptions" },
];

export function topSeasonPlayers(rows, allowedTeams, limit = 3) {
  const leaders = LEADER_CATEGORIES.map(({ key, title }) => ({ key, title, players: [] }));
  for (const row of rows) {
    if (!row.playerUid || !allowedTeams.has(String(row.tgid))) continue;
    for (const { key, players } of leaders) {
      const value = row[key];
      if (!Number.isFinite(value) || value <= 0) continue;
      const index = players.findIndex(({ value: preceding, pgid }) =>
        value > preceding || (value === preceding && Number(row.pgid) < Number(pgid)));
      if (index < 0 && players.length >= limit) continue;
      players.splice(index < 0 ? players.length : index, 0,
        { playerUid: row.playerUid, teamId: String(row.tgid), pgid: row.pgid, value });
      if (players.length > limit) players.pop();
    }
  }
  return leaders;
}

// Positive totals are required for leader cards. Players tied on a total share
// a rank; non-qualifying team leaders retain their total but get no rank.
const groupByStat = { passYds: "Passing", rushYds: "Rushing", recvYds: "Receiving" };
export function rankedTeamLeaders(rows, allowedTeams, controlledTeams, teamGames) {
  const byTeam = new Map([...controlledTeams].map((id) => [id, []]));
  for (const row of rows) byTeam.get(String(row.tgid))?.push(row);
  const teamLeaders = new Map([...byTeam].map(([id, players]) =>
    [id, topSeasonPlayers(players, new Set([id]), 1)]));
  const teamRows = new Map([...byTeam.values()].flat().map((row) => [row.pgid, row]));
  for (const { key } of LEADER_CATEGORIES) {
    const eligible = (row) => qualifiesForPlayerStats(row, groupByStat[key], teamGames.get(String(row.tgid)));
    const qualified = rows.filter((row) => row.playerUid && allowedTeams.has(String(row.tgid)) &&
      Number.isFinite(row[key]) && row[key] > 0 && eligible(row)).map((row) => row[key]).sort((a, b) => b - a);
    const ranks = new Map();
    qualified.forEach((value, index) => { if (!ranks.has(value)) ranks.set(value, index + 1); });
    for (const categories of teamLeaders.values()) {
      const player = categories.find((category) => category.key === key).players[0];
      if (player) player.rank = eligible(teamRows.get(player.pgid)) ? ranks.get(player.value) ?? null : null;
    }
  }
  return teamLeaders;
}

const ordinalRule = new Intl.PluralRules("en-US", { type: "ordinal" });
const ordinalSuffix = { one: "st", two: "nd", few: "rd", other: "th" };
export const playerRankOrdinal = (rank) => `${rank}${ordinalSuffix[ordinalRule.select(rank)]}`;

export function schoolImpactPlayers(teams, controlledTeams, playersByPgid) {
  const byTeam = new Map();
  for (const team of teams) {
    const id = String(team.tgid);
    if (!controlledTeams.has(id) || !Array.isArray(team.impactPlayerPgids)) continue;
    const players = team.impactPlayerPgids.flatMap((pgid) => {
      const player = playersByPgid.get(pgid);
      return player?.playerUid && String(player.tgid) === id ? [player] : [];
    }).sort((a, b) => (b.povr ?? -1) - (a.povr ?? -1));
    byTeam.set(id, players);
  }
  return byTeam;
}

const storyStats = {
  passing: [["passYds", "Pass yds"], ["passTd", "Pass TD"], ["passComp", "Completions"]],
  rushing: [["rushYds", "Rush yds"], ["rushTd", "Rush TD"], ["rushAtt", "Carries"]],
  receiving: [["recvYds", "Rec yds"], ["recvTd", "Rec TD"], ["recvCat", "Catches"]],
  defense: [["defTkl", "Tackles"], ["defSack", "Sacks"], ["defInt", "INT"]],
  sacks: [["defSack", "Sacks"], ["defTfl", "TFL"], ["defTkl", "Tackles"]],
  picks: [["defInt", "INT"], ["defPDef", "Pass breakups"], ["defTkl", "Tackles"]],
  kicking: [["fgm", "FG made"], ["fga", "FG attempts"], ["fgLong", "Long"]],
  punting: [["puntYds", "Punt yds"], ["puntAtt", "Punts"], ["puntLong", "Long"]],
  line: [["olPancakes", "Pancakes"], ["olSacksAllowed", "Sacks allowed"]],
  returns: [["krYds", "Kick return yds"], ["prYds", "Punt return yds"], ["krTd", "Kick return TD"], ["prTd", "Punt return TD"]],
};
function hintedCategory(text) {
  const hints = [
    ["returns", /\b(kick|punt)[ -]return|\breturn(er|s)?\b/i],
    ["sacks", /\b(sacks?|pass[ -]rush|backfield)\b/i],
    ["picks", /\b(interceptions?|pick[ -]?six|picked off)\b/i],
    ["defense", /\b(defen[cs]e|defensive|tackles?|shutdown)\b/i],
    ["passing", /\b(pass(?:es|er|ing)?|quarterback|throws?|through the air|air raid)\b/i],
    ["receiving", /\b(catch(?:es)?|caught|receiv(?:er|ing)|receptions?|hands)\b/i],
    ["rushing", /\b(rush(?:es|er|ing)?|runn(?:ing|er)|ground game|carries|tailback)\b/i],
    ["kicking", /\b(field goal|kicker|kicks)\b/i],
    ["punting", /\bpunt(?:s|er|ing)?\b/i],
    ["line", /\b(block(?:s|er|ing)|pancakes)\b/i],
  ];
  return hints.find(([, pattern]) => pattern.test(text ?? ""))?.[0];
}

function positionCategory(position) {
  if (position === 0) return "passing";
  if ([1, 2].includes(position)) return "rushing";
  if ([3, 4].includes(position)) return "receiving";
  if (position >= 5 && position <= 9) return "line";
  if (position >= 10 && position <= 18) return "defense";
  if (position === 19) return "kicking";
  if (position === 20) return "punting";
}

export function featuredSeasonStats(cover, player) {
  if (!player) return [];
  for (const key of new Set([hintedCategory(cover?.headline), hintedCategory(cover?.summary), positionCategory(player.position)])) {
    const fields = storyStats[key] ?? [];
    if (!fields.some(([stat]) => Number.isFinite(player[stat]) && player[stat] > 0)) continue;
    return fields.flatMap(([stat, label]) => Number.isFinite(player[stat]) ? [{ stat, label, value: player[stat] }] : []).slice(0, 3);
  }
  return [];
}

// Use the decoded rating (povr), not the raw PLAY lookup level (overall).
export function topRatedMatchupPlayers(rows, matchupTeams) {
  const byTeam = new Map([...matchupTeams].map((id) => [id, {}]));
  for (const row of rows) {
    const best = byTeam.get(String(row.tgid));
    if (!best || !row.playerUid || !Number.isInteger(row.povr) || row.povr < 1 || row.povr > 99 ||
        !Number.isInteger(row.position) || row.position < 0 || row.position > 18) continue;
    const unit = row.position < 10 ? "offense" : "defense";
    const previous = best[unit];
    if (!previous || row.povr > previous.povr ||
        (row.povr === previous.povr && String(row.playerUid).localeCompare(String(previous.playerUid)) < 0)) {
      best[unit] = row;
    }
  }
  for (const [id, best] of byTeam) {
    byTeam.set(id, ["offense", "defense"].flatMap((unit) => {
      const row = best[unit];
      return row ? [{
        playerUid: row.playerUid, position: row.position, overall: row.povr, unit,
        jersey: row.jersey ?? null, classYear: row.classYear ?? null,
        stat: featuredSeasonStats(null, row).find(({ value }) => value > 0),
      }] : [];
    }));
  }
  return byTeam;
}

export function pollForEdition(snapshot, week) {
  return { ap: snapshot?.ap ?? [],
    bowl: week >= BOWL_POLL_FIRST_WEEK && snapshot?.week >= BOWL_POLL_FIRST_WEEK ? snapshot.bowl ?? [] : [] };
}

export function activePollForEdition(bowl, choice) {
  return bowl.length && choice !== "ap" ? "bowl" : "ap";
}
