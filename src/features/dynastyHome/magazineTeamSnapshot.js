import { BOWL_POLL_FIRST_WEEK } from "./homeStats.js";
import { teamDashboardStats } from "./teamDashboardStats.js";

export function magazineTeamSnapshot(cover, { games, teams }, pollSnapshot) {
  const { week, teamId } = cover;
  const id = String(teamId);
  const metrics = teamDashboardStats({
    teams, stats: [], games: games.filter((game) => game.week <= week), teamIds: new Set([id]),
  }).get(id);
  const rank = (key) => metrics?.find((stat) => stat.key === key)?.rank;
  const details = [];
  const story = `${cover.headline ?? ""} ${cover.summary ?? ""}`;
  const wantsBowl = /\b(?:bowl|playoff) rankings?\b/i.test(story);
  const wantsAp = /\bAP (?:poll|rankings?|top 25)\b/i.test(story);
  const bowl = pollSnapshot?.week >= BOWL_POLL_FIRST_WEEK ? pollSnapshot.bowl ?? [] : [];
  const ap = pollSnapshot?.ap ?? [];
  const preferBowl = wantsBowl || (!wantsAp && week >= BOWL_POLL_FIRST_WEEK && bowl.length > 0);
  const pool = preferBowl ? bowl : ap;
  const pollRank = pool.find((row) => String(row.teamId) === id)?.rank;
  if (pollRank != null && Number.isInteger(pollSnapshot?.week)) {
    const latest = pollSnapshot.week !== week;
    details.push({ label: `${latest ? "Latest " : ""}${preferBowl ? "Bowl" : "AP"}`, rank: pollRank,
      title: `Saved poll · ${pollSnapshot.week === 0 ? "Preseason" : `Week ${pollSnapshot.week}`}` });
  }
  for (const [key, label, title] of [
    ["offPtsPerGame", "Scoring offense", "FBS points scored per game through this edition"],
    ["defPtsPerGame", "Scoring defense", "FBS points allowed per game through this edition"],
  ]) {
    const value = rank(key);
    if (value != null) details.push({ label, rank: value, title });
  }
  return details;
}
