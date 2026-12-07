// Recruiting records stay keyed to their dynasty season; UI class years are the following year.
export function dynastySeasonToRecruitingClassYear(seasonYear) {
  if (seasonYear == null || String(seasonYear).trim() === "") return null;
  const year = Number(seasonYear);
  return Number.isFinite(year) ? year + 1 : null;
}

export function recruitingClassToDynastySeason(classYear) {
  if (classYear == null || String(classYear).trim() === "") return null;
  const year = Number(classYear);
  return Number.isFinite(year) ? year - 1 : null;
}

// Older ranking snapshots used the source dynasty season as their year key.
export function recruitingRankingLookupYears(classYear) {
  const sourceYear = recruitingClassToDynastySeason(classYear);
  return [...new Set([Number(classYear), sourceYear].filter(Number.isFinite))];
}

// Ranking snapshots imported before class-year standardization may be keyed by
// their source season. Prefer the class-year interpretation when its prior
// season has recruiting records; otherwise recognize the legacy source-year key.
export function recruitingRankingStoredYearToClassYear(storedYear, sourceSeasonYears) {
  if (storedYear == null || String(storedYear).trim() === "") return null;
  const year = Number(storedYear);
  if (!Number.isFinite(year)) return null;
  const sourceYears = new Set(Array.from(sourceSeasonYears ?? [], Number));
  if (sourceYears.has(year - 1) || !sourceYears.has(year)) return year;
  return dynastySeasonToRecruitingClassYear(year);
}
