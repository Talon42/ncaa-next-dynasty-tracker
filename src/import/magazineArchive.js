// Covers are small, keyed by season and edition week, and travel with the dynasty in backups.
export function mergeMagazineEditions(archive, year, editions, { preserve = false } = {}) {
  if (!editions?.length) return archive;
  const season = { ...archive?.[year] };
  let changed = false;
  for (const edition of editions) {
    if (!Number.isSafeInteger(edition.week) || edition.week < 0 || edition.week > 31 || !edition.headline) continue;
    const previous = season[edition.week];
    if (previous && (preserve || (
      previous.headline === edition.headline && previous.summary === edition.summary && previous.teamId === edition.teamId
    ))) continue;
    season[edition.week] = edition;
    changed = true;
  }
  return changed ? { ...archive, [year]: season } : archive;
}
