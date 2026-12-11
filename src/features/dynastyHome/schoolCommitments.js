// Weekly highlight archives are capped league-wide. Don't represent those
// excerpts as a complete school board or read a later snapshot into an older edition.
export function schoolCommitmentSource({ recruitingWeek, isCurrent, savePhase, offseason }) {
  if (recruitingWeek != null) {
    return Number(offseason?.week) === recruitingWeek ? "offseason" : "tracked";
  }
  if (isCurrent && savePhase === "offseason" && offseason?.week != null) return "offseason";
  // The weekly highlight watermark is not the timestamp of the mutable full board.
  return isCurrent ? "season" : "tracked";
}

export function trackedSchoolCommitments(weeks, through, teamId) {
  const byId = new Map();
  for (const [week, rows] of Object.entries(weeks ?? {}).sort(([a], [b]) => Number(a) - Number(b))) {
    if (Number(week) > through) continue;
    for (const row of rows) {
      if (String(row.teamId) === teamId) byId.set(row.prid, row);
    }
  }
  return [...byId.values()].sort((a, b) =>
    (a.nationalRank ?? Infinity) - (b.nationalRank ?? Infinity) || a.name.localeCompare(b.name));
}
