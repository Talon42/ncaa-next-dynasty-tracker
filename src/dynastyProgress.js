import { db } from "./db";

import { loadDynastyGames } from "./dynastyGames";
import { hasCompletedNationalChampionship } from "./gameResults";

// Checks progression against the archived seasons. The importer repeats this inside its write transaction.
export async function getDynastyImportYear(dynasty, progress) {
  if (!dynasty) throw new Error("This dynasty is no longer available.");
  const startYear = Number(dynasty.startYear);
  const year = startYear + progress.seasonIndex;
  if (!Number.isSafeInteger(year) || startYear <= 0) {
    throw new Error("This dynasty needs a valid tracker start year before it can import a save.");
  }

  const latest = await db.teamSeasons.where("dynastyId").equals(dynasty.id).last();
  const previous = dynasty.lastDynastyImport;
  if (progress.deferred) {
    const archived = (await loadDynastyGames(dynasty.id, year)).some(hasCompletedNationalChampionship);
    const explanation = archived
      ? "The completed " + year + " season is already archived."
      : "The tracker cannot confirm a final " + year + " archive. If you have a save from the end of that season, import it before advancing.";
    const nextStep = latest
      ? " Import can resume with the next preseason."
      : " To start tracking this dynasty, import a Year 1 save from before the offseason.";
    throw new Error("Import deferred during offseason or recruiting. " + explanation + nextStep);
  }

  if (!latest && progress.seasonIndex > 0) {
    throw new Error("A new tracker dynasty must start with an in-game Year 1 save. This save is from Year " + (progress.seasonIndex + 1) + ".");
  }
  if (latest && (year < latest.seasonYear || (previous?.seasonYear === year && progress.week < previous.week))) {
    throw new Error("This save is older than the latest import. Select the current save to protect the archive.");
  }
  if (latest && !previous && year === latest.seasonYear) {
    throw new Error("This year is already archived from the legacy importer. Import the following in-game season to continue.");
  }
  if (latest && year > latest.seasonYear + 1) {
    throw new Error("This save skips a season. Import a save from " + (latest.seasonYear + 1) + " before advancing the archive.");
  }
  return year;
}
