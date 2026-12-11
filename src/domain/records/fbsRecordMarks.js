import { getConferenceName, isFbsConferenceName } from "../games/conferences.js";
import { hasSeasonGameResult, isSeniorBowlTeam } from "../games/gameResults.js";
import { comparableGameMetrics, fbsSeedsByKey } from "./fbsRecordCatalog.js";

export function fbsTeamIds(teams) {
  return new Set(teams.filter(({ tgid, ttyp, cgid }) =>
    tgid != null && String(tgid) !== "511" && !isSeniorBowlTeam(tgid) &&
    (Number.isInteger(ttyp) ? ttyp === 0 : isFbsConferenceName(getConferenceName(cgid)))
  ).map(({ tgid }) => String(tgid)));
}

function setMark(marks, scope, metric, value, holder) {
  if (!Number.isFinite(value) || value <= 0) return;
  const key = `${scope}:${metric}`;
  const old = marks.get(key);
  if (!old || old.value < value) {
    marks.set(key, { key, scope, metric, value, holders: [holder] });
  } else if (old.value === value && !old.holders.some((match) => match.identity === holder.identity)) {
    marks.set(key, { ...old, holders: [...old.holders, holder] });
  }
}

const standoutFields = {
  Passing: { passYds: "yards", passComp: "completions", passAtt: "attempts" },
  Rushing: { rushYds: "yards", rushAtt: "attempts" },
  Receiving: { recvYds: "yards", recvCat: "receptions" },
};

export function addFbsGameAndTeamMarks(marks, { games, teamStats, eligible, seasonYear }) {
  const season = new Map();
  for (const game of games) {
    if (!hasSeasonGameResult(game) || isSeniorBowlTeam(game.homeTgid) || isSeniorBowlTeam(game.awayTgid) ||
      ![game.homeScore, game.awayScore].every((score) => Number.isInteger(score) && score >= 0)) continue;
    const homeTgid = String(game.homeTgid);
    const awayTgid = String(game.awayTgid);
    const route = { homeTgid, awayTgid, week: game.week };
    const key = `${seasonYear}:${game.week}:${awayTgid}:${homeTgid}`;
    const gameHolder = (teamId, opponentId, identity, name) => ({ teamId, opponentId, seasonYear,
      game: route, identity: `${key}:${identity}`, name });
    for (const [teamId, opponentId, points, opponentPoints] of [
      [homeTgid, awayTgid, game.homeScore, game.awayScore], [awayTgid, homeTgid, game.awayScore, game.homeScore],
    ]) {
      const totals = season.get(teamId) ?? { games: 0, points: 0, wins: 0 };
      totals.games++;
      totals.points += points;
      if (points > opponentPoints) totals.wins++;
      season.set(teamId, totals);
      const holder = gameHolder(teamId, opponentId, teamId);
      setMark(marks, `${teamId}/schoolGame`, "gamePoints", points, holder);
      if (eligible.has(teamId)) setMark(marks, "fbsGame", "gamePoints", points, holder);
    }
    if (eligible.has(homeTgid) || eligible.has(awayTgid)) {
      setMark(marks, "fbsGame", "gameCombined", game.homeScore + game.awayScore, gameHolder(homeTgid, awayTgid, "combined"));
    }
    for (const line of game.boxScore?.standouts ?? []) {
      const teamId = String(line.teamId);
      if (!line.name || ![homeTgid, awayTgid].includes(teamId)) continue;
      const holder = gameHolder(teamId, teamId === homeTgid ? awayTgid : homeTgid, `${line.sourcePlayerId}:${line.kind}`, line.name);
      for (const [metric, field] of Object.entries(standoutFields[line.kind] ?? {})) {
        if (!comparableGameMetrics.has(metric)) continue;
        setMark(marks, `${teamId}/schoolGame`, metric, line[field], holder);
        if (eligible.has(teamId)) setMark(marks, "fbsGame", metric, line[field], holder);
      }
    }
  }
  const statsByTeam = new Map(teamStats.map((row) => [String(row.tgid), row]));
  for (const teamId of eligible) {
    const totals = season.get(teamId);
    if (!totals?.games) continue;
    const holder = { teamId, seasonYear, identity: `${teamId}:${seasonYear}` };
    setMark(marks, "fbsTeam", "teamWins", totals.wins, holder);
    setMark(marks, "fbsTeam", "teamPoints", totals.points, holder);
    const stats = statsByTeam.get(teamId);
    setMark(marks, "fbsTeam", "teamYds", stats?.tsoy, holder);
    setMark(marks, "fbsTeam", "teamPassYds", stats?.tsop, holder);
  }
  return marks;
}

export function nationalPlayerMarks(marks) {
  const official = new Map();
  for (const row of marks.values()) {
    if (row.scope !== "season" && row.scope !== "career") continue;
    const scope = row.scope === "season" ? "fbsSeason" : "fbsCareer";
    const key = `${scope}:${row.metric}`;
    official.set(key, { ...row, scope, key });
  }
  return official;
}

export function compareFbsMark(seed, candidate) {
  if (!seed.comparable || !candidate || candidate.value < seed.value) return "historical";
  return candidate.value === seed.value ? "tied" : "beaten";
}

export function nationalBenchmarksExceeded(marks) {
  return [...marks].filter(([key, mark]) => {
    const seed = fbsSeedsByKey.get(key);
    return seed && compareFbsMark(seed, mark) === "beaten";
  });
}
