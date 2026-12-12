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
        const featuredPlayerId = previous.featuredPlayerId ??
          (featuredPlayer === edition.featuredPlayer ? edition.featuredPlayerId : undefined);
        if (game === previous.game && featuredPlayer === previous.featuredPlayer &&
            featuredPlayerId === previous.featuredPlayerId) continue;
        season[edition.week] = { ...previous, ...(game && { game }), ...(featuredPlayer && { featuredPlayer }),
          ...(featuredPlayerId != null && { featuredPlayerId }) };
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
  return { seasonYear: year, week: progress.week, players: progress.notableInjuries,
    ...(Array.isArray(progress.additionalInjuries) && { additionalPlayers: progress.additionalInjuries }) };
}

// INJY is the full list of active injuries at the time the save was made.
// Keep actual weekly snapshots rather than projecting when a player recovered.
export function mergeInjuryEditions(archive, year, progress, previous, { preserve = false } = {}) {
  if (!["season", "preseason"].includes(progress?.dynastyPhase?.name) ||
      !Number.isInteger(progress.week) || progress.week < 0 || !Array.isArray(progress.notableInjuries)) return archive;
  let result = archive;
  if (previous && Number.isInteger(previous.week) && !archive?.[previous.seasonYear]?.[previous.week]) {
    result = { ...result, [previous.seasonYear]: { ...result?.[previous.seasonYear], [previous.week]: previous } };
  }
  const recorded = result?.[year]?.[progress.week];
  if (recorded && preserve) return result;
  const incoming = nextInjurySnapshot(null, year, progress);
  if (JSON.stringify(incoming) === JSON.stringify(recorded)) return result;
  return { ...result, [year]: { ...result?.[year], [progress.week]: incoming } };
}

// TEAM owns the live poll, not a history. Keep the latest snapshot shape for
// existing archives, with only the weeks actually observed in the extension.
export function mergePollSnapshot(archive, year, progress, { preserve = false } = {}) {
  if (!progress?.dynastyPolls || !["season", "preseason"].includes(progress.dynastyPhase?.name) ||
      !Number.isInteger(progress.week) || progress.week < 0 || progress.week > 31) return archive;
  const season = archive?.[year];
  const { editions, ...latest } = season ?? {};
  const incoming = { week: progress.week, ...progress.dynastyPolls };
  const legacy = Number.isInteger(latest.week) ? latest : null;
  const recorded = editions?.[incoming.week] ?? (legacy?.week === incoming.week ? legacy : null);
  // A protected import can fill a missing week (or add Coaches to a legacy
  // copy), but never replace a poll already read from a save for that week.
  const samePolls = recorded && ["ap", "bowl"].every((key) =>
    JSON.stringify(recorded[key]) === JSON.stringify(incoming[key]));
  const snapshot = preserve && recorded ? (samePolls ? { ...incoming, ...recorded } : recorded) : incoming;
  if (editions?.[incoming.week] && JSON.stringify(snapshot) === JSON.stringify(editions[incoming.week])) return archive;
  const nextEditions = { ...(legacy && { [legacy.week]: legacy }), ...editions, [incoming.week]: snapshot };
  const nextLatest = !legacy || incoming.week >= legacy.week ? snapshot : legacy;
  return { ...archive, [year]: { ...nextLatest, editions: nextEditions } };
}
