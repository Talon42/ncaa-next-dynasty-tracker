// Weekly highlight archives are capped league-wide. Don't represent those
// excerpts as a complete school board or read a later snapshot into an older edition.
export function schoolCommitmentSource({ recruitingWeek, isCurrent, savePhase, offseason }) {
  if (recruitingWeek != null) {
    return Number(offseason?.week) === recruitingWeek ? "offseason" : "carried";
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

const nameKey = ({ name, firstName, lastName }) =>
  (name || [firstName, lastName].filter(Boolean).join(" ")).trim().toLocaleLowerCase("en-US").replace(/\s+/g, " ");

// PRIDs are reassigned when MRCT becomes RCPT. Join only confirmed week-zero
// carryovers, with a unique matching name and hometown on both boards.
export function mergeSchoolCommitmentBoards(inSeasonRows, offseasonRows) {
  const keyFor = (row) => {
    const name = nameKey(row);
    return name && row.hometownId != null && row.stateId != null
      ? JSON.stringify([name, String(row.hometownId), String(row.stateId)]) : null;
  };
  const committed = (row) => row.committed && row.committedTeamId != null;
  const prior = inSeasonRows.filter((row) => committed(row) && !row.transfer);
  const next = offseasonRows.filter(committed);
  const countKeys = (rows) => {
    const counts = new Map();
    for (const row of rows) {
      const key = keyFor(row);
      if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  };
  const oldCounts = countKeys(prior);
  const carriedCounts = countKeys(next.filter((row) => row.inSeason && !row.transfer));
  return [
    ...prior.filter((row) => {
      const key = keyFor(row);
      return oldCounts.get(key) !== 1 || carriedCounts.get(key) !== 1;
    }).map((row) => ({ ...row, commitmentKey: `season:${row.prid}` })),
    ...next.map((row) => ({ ...row, commitmentKey: `offseason:${row.prid}` })),
  ].sort((a, b) => Number(!!a.transfer) - Number(!!b.transfer)
    || (a.nationalRank ?? Infinity) - (b.nationalRank ?? Infinity)
    || (b.overallRating ?? -1) - (a.overallRating ?? -1)
    || a.name.localeCompare(b.name));
}
