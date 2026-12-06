import { decodeNameFromPlayRow, tableDumpToCsv } from "../tdbCsvBridge.js";
import { decodeTableWithLayout } from "./decodeWithLayout.js";
import { extractDb08ChunksFromDynastySave } from "./extractDynastyDb.js";
import { parseDb08TableDirectory, sliceDb08TableBytes } from "./db08.js";

export function dynastySaveBytesToCsvFiles({ saveBytes, layout }) {
  const { db1Bytes, db2Bytes } = extractDb08ChunksFromDynastySave(saveBytes);
  const { byName } = parseDb08TableDirectory(db1Bytes);

  function decode(tableName) {
    const entry = byName.get(tableName);
    if (!entry) throw new Error("Missing table " + tableName + " in the dynasty save.");
    try {
      return decodeTableWithLayout(sliceDb08TableBytes(db1Bytes, entry), layout.tables[tableName]);
    } catch (error) {
      throw new Error(tableName + ": " + error.message);
    }
  }

  const [season, extraSeason] = decode("SEAI");
  const [mode, extraMode] = decode("MOIN");
  if (!season || extraSeason || !mode || extraMode || mode.MTYP !== 1 || !season.SERW || season.SEOW <= season.SERW) {
    throw new Error("The save is missing valid NCAA Next dynasty season or phase information.");
  }

  const progress = {
    seasonIndex: season.SEYR,
    week: season.SEWN,
    honorsAvailable: season.SEWN > season.SERW,
  };
  if (db2Bytes || mode.MCSA === 8 || mode.MCSA === 10) {
    return { progress, deferred: true };
  }
  if (mode.MCSA !== 3) {
    throw new Error("This dynasty phase is unsupported. Try importing a saved preseason or in-season snapshot.");
  }

  const files = [];
  for (const tableName of Object.keys(layout.tables)) {
    if (tableName === "SEAI" || tableName === "MOIN") continue;
    if (tableName === "PLGA" && !byName.has(tableName)) continue;
    const rows = decode(tableName);
    const fields = layout.tables[tableName].map((Name) => ({ Name }));
    const extraColumns = tableName === "PLAY" ? ["FirstName", "LastName"] : [];
    if (tableName === "PLAY") {
      for (const row of rows) Object.assign(row, decodeNameFromPlayRow(row));
    }
    const text = tableDumpToCsv({ fields, rows, extraColumns });
    files.push({ name: tableName + ".csv", text, type: "text/csv" });
  }
  return { progress, files };
}
