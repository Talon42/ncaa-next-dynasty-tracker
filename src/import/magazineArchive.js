// Covers are small, keyed by season and edition week, and travel with the dynasty in backups.
export function mergeMagazineEditions(archive, year, editions, { preserve = false } = {}) {
  if (!editions?.length) return archive;
  const season = { ...archive?.[year] };
  let changed = false;
  for (const edition of editions) {
    if (!Number.isSafeInteger(edition.week) || edition.week < 0 || edition.week > 31 || !edition.headline) continue;
    const previous = season[edition.week];
    if (previous) {
      const sameCover = previous.headline === edition.headline && previous.summary === edition.summary &&
        previous.teamId === edition.teamId;
      if (preserve && !sameCover) continue;
      if (sameCover) {
        let game = previous.game ?? edition.game;
        if (game && edition.game && !game.periods?.length && edition.game.periods?.length &&
            ["week", "awayTeamId", "homeTeamId", "awayScore", "homeScore"].every((key) => game[key] === edition.game[key])) {
          game = edition.game;
        }
        const featuredPlayer = previous.featuredPlayer ?? edition.featuredPlayer;
        if (game === previous.game && featuredPlayer === previous.featuredPlayer) continue;
        season[edition.week] = { ...previous, ...(game && { game }), ...(featuredPlayer && { featuredPlayer }) };
        changed = true;
        continue;
      }
    }
    season[edition.week] = edition;
    changed = true;
  }
  return changed ? { ...archive, [year]: season } : archive;
}

// An empty current snapshot clears recovered players. Missing data and older saves do not.
export function nextInjurySnapshot(previous, year, progress) {
  if (!Array.isArray(progress?.notableInjuries)) return previous;
  if (previous && (previous.seasonYear > year ||
      (previous.seasonYear === year && previous.week > progress.week))) return previous;
  return { seasonYear: year, week: progress.week, players: progress.notableInjuries };
}
