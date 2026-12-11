import { db } from "../database/db";
import { addRecordSeason, careerRecordMarks, createRecordBaseline, currentRecordMarks } from "../domain/records/playerRecords";

let previousArchive;

export async function readRecordBaseline(dynastyId, beforeYear) {
  const keys = await db.playerSeasonStats.where("[dynastyId+seasonYear]")
    .between([dynastyId, 0], [dynastyId, beforeYear], true, false)
    .uniqueKeys();
  const index = createRecordBaseline();
  for (const key of keys) {
    const rows = await db.playerSeasonStats.where("[dynastyId+seasonYear]").equals(key).toArray();
    addRecordSeason(index, rows);
  }
  return index;
}

export async function recordMarksForRefresh(dynasty, year, rows) {
  const { id, recordHistoryRevision } = dynasty;
  const key = JSON.stringify([id, recordHistoryRevision, year]);
  if (previousArchive?.key !== key) {
    const archive = await readRecordBaseline(id, year);
    archive.marks = careerRecordMarks(archive);
    previousArchive = { key, archive };
  }
  return currentRecordMarks(previousArchive.archive, rows);
}
