export function isAssignedMatchup({ homeTgid, awayTgid }) {
  const home = String(homeTgid ?? "");
  const away = String(awayTgid ?? "");
  return Boolean(home && away && home !== "511" && away !== "511" && home !== away);
}

export function hasCompletedMatchup(game) {
  return isAssignedMatchup(game) && game.homeScore != null && game.awayScore != null;
}

export function countCompletedGamesByTeam(games) {
  const counts = new Map();
  for (const game of games) {
    if (!hasCompletedMatchup(game)) continue;
    const home = String(game.homeTgid);
    const away = String(game.awayTgid);
    counts.set(home, (counts.get(home) ?? 0) + 1);
    counts.set(away, (counts.get(away) ?? 0) + 1);
  }
  return counts;
}
