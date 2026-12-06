import { db } from "./db";

import { getCompletedChampionshipSeasons, loadDynastyGames } from "./dynastyGames";
import { hasCompletedNationalChampionship } from "./gameResults";

export function formatDynastyWeek(week) {
  if (week == null) return "Week unknown";
  return week === 0 ? "Preseason" : `Week ${week}`;
}

export function getDynastySaveYear(dynasty, seasonIndex) {
  if (!dynasty) throw new Error("This dynasty is no longer available.");
  const startYear = Number(dynasty.startYear);
  const year = startYear + seasonIndex;
  if (!Number.isSafeInteger(startYear) || startYear <= 0) {
    throw new Error("This dynasty needs a valid tracker start year before it can import a save.");
  }
  if (!Number.isSafeInteger(year) || !Number.isSafeInteger(seasonIndex) || seasonIndex < 0) {
    throw new Error("The save has an invalid season or week.");
  }
  return year;
}

// Reads archive state to plan a refresh. The importer checks the archive revision before writing.
export async function getDynastyImportPlan(dynasty, progress) {
  const year = getDynastySaveYear(dynasty, progress.seasonIndex);
  if (!Number.isSafeInteger(progress.week) || progress.week < 0) {
    throw new Error("The save has an invalid season or week.");
  }

  const latest = await db.teamSeasons.where("dynastyId").equals(dynasty.id).last();
  const previous = dynasty.lastDynastyImport;
  const archivedGames = await loadDynastyGames(dynasty.id, year);
  const archivedComplete = archivedGames.some(hasCompletedNationalChampionship);
  if (progress.deferred) {
    const explanation = archivedComplete
      ? "The completed " + year + " season is already archived."
      : "The tracker cannot confirm a final " + year + " archive. If you have a save from the end of that season, import it before advancing.";
    const nextStep = latest
      ? " Import can resume with the next preseason."
      : " To start tracking this dynasty, import a save from before the offseason or wait for the next preseason.";
    throw new Error("Import deferred during offseason or recruiting. " + explanation + nextStep);
  }

  const latestYear = latest?.seasonYear;
  const historical = latestYear != null && year < latestYear;
  const coverage = { ...dynasty.seasonCoverage };
  const archivedWeek = previous?.seasonYear === year ? previous.week : coverage[year]?.week;
  if (historical && archivedComplete) {
    throw new Error(`The completed ${year} season is already archived. Refresh from the current save to continue tracking.`);
  }
  if (archivedWeek != null && progress.week < archivedWeek) {
    throw new Error("This save is older than the archived snapshot for that season. Select a more recent save to refresh the archive.");
  }

  const gaps = [];
  const firstYear = dynasty.seasonCoverage ? latestYear ?? startYear : startYear;
  const cutoffYear = Math.max(year, latestYear ?? year);
  const archivedYears = new Set();
  if (firstYear < cutoffYear && latestYear != null) {
    if (firstYear === latestYear) {
      archivedYears.add(latestYear);
    } else {
      const keys = await db.teamSeasons.where({ dynastyId: dynasty.id }).primaryKeys();
      for (const [, savedYear] of keys) {
        if (savedYear < cutoffYear) archivedYears.add(savedYear);
      }
    }
  }
  const completedYears = await getCompletedChampionshipSeasons(dynasty.id, archivedYears);
  for (let missed = firstYear; missed < cutoffYear; missed += 1) {
    if (completedYears.has(missed) || coverage[missed]) continue;
    const status = archivedYears.has(missed) ? "partial" : "missing";
    coverage[missed] = { status, week: previous?.seasonYear === missed ? previous.week : null };
    if (missed !== year) gaps.push({ year: missed, status });
  }

  return {
    year,
    historical,
    archivedGames,
    latest: latestYear == null ? null : {
      year: latestYear,
      week: previous?.seasonYear === latestYear ? previous.week : null,
    },
    gaps,
    coverage,
    legacy: latestYear === year && previous?.seasonYear !== year,
  };
}
