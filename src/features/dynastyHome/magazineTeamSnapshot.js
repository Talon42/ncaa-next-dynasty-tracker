import { BOWL_POLL_FIRST_WEEK } from "./homeStats.js";
import { teamDashboardStats } from "./teamDashboardStats.js";

const statLabels = {
  offPtsPerGame: "Scoring offense", defPtsPerGame: "Scoring defense",
  totOffYpg: "Total offense", passYpg: "Pass offense", rushYpg: "Rush offense",
  defTotYpg: "Total defense", defPassYpg: "Pass defense", defRushYpg: "Rush defense",
};

export function magazineTeamSnapshot(cover, { games, teams, rawTeamStats = [] }, pollSnapshot) {
  const { week, teamId } = cover;
  const id = String(teamId);
  // Team season rows are cumulative and reflect the latest imported week, so
  // use them to discover the strongest categories and make that scope explicit.
  const hasSavedStats = rawTeamStats.some((row) => String(row.tgid) === id);
  const metrics = teamDashboardStats({
    teams, stats: hasSavedStats ? rawTeamStats : [],
    games: hasSavedStats ? games : games.filter((game) => game.week <= week), teamIds: new Set([id]),
    includeDefenseSplits: true,
  }).get(id);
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
  const topRanks = (metrics ?? []).filter((stat) => stat.rank != null)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 2);
  for (const stat of topRanks) {
    const displayLabel = statLabels[stat.key] ?? stat.label;
    const label = hasSavedStats ? `Latest · ${displayLabel}` : displayLabel;
    details.push({ label, rank: stat.rank, title: hasSavedStats
      ? `Latest saved FBS ${stat.label.toLowerCase()} per game rank` : `FBS ${displayLabel.toLowerCase()} through this edition` });
  }
  return details;
}
