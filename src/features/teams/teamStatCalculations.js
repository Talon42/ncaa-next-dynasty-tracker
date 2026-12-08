function round1(value) {
  return Number.isFinite(value) ? Math.round(value * 10) / 10 : null;
}

function stat(stats, key) {
  const value = stats[key] ?? Object.entries(stats).find(([name]) => name.toLowerCase() === key.toLowerCase())?.[1];
  const number = Number(value ?? 0);
  return Number.isFinite(number) ? number : 0;
}

// Keep displayed per-game values pure so archive checks can exercise them without React.
export function deriveTeamPerGameStats(stats, { games = 0, pointsFor = 0, pointsAgainst = 0 } = {}) {
  const gp = Number(games);
  const defPass = stat(stats, "tsdp");
  const defRush = stat(stats, "tsdy");
  const defTotal = defPass + defRush;
  const perGame = (value) => gp > 0 ? round1(value / gp) : null;
  return {
    defTotYds: defTotal,
    defPtsPerGame: perGame(pointsAgainst),
    offPtsPerGame: perGame(pointsFor),
    passYpg: perGame(stat(stats, "tsop")),
    rushYpg: perGame(stat(stats, "tsor")),
    totOffYpg: perGame(stat(stats, "tsoy")),
    defTotYpg: perGame(defTotal),
    defPassYpg: perGame(defPass),
    defRushYpg: perGame(defRush),
    penPerGame: perGame(stat(stats, "tspe")),
  };
}
