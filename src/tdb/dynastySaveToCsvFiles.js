import { decodeNameFromPlayRow, tableDumpToCsv } from "../tdbCsvBridge.js";
import { decodeTableWithLayout } from "./decodeWithLayout.js";
import { extractDb08ChunksFromDynastySave } from "./extractDynastyDb.js";
import { parseDb08TableDirectory, sliceDb08TableBytes } from "./db08.js";

export function dynastySaveBytesToCsvFiles({ saveBytes, layout }) {
  const { db1Bytes, db2Bytes } = extractDb08ChunksFromDynastySave(saveBytes);
  const { byName } = parseDb08TableDirectory(db1Bytes);

  function decode(tableName, bytes = db1Bytes, directory = byName, fields = layout.tables[tableName]) {
    const entry = directory.get(tableName);
    if (!entry) throw new Error("Missing table " + tableName + " in the dynasty save.");
    try {
      return decodeTableWithLayout(sliceDb08TableBytes(bytes, entry), fields);
    } catch (error) {
      throw new Error(tableName + ": " + error.message);
    }
  }

  function toCsv(name, rows, names, extraColumns = []) {
    const fields = names.map((Name) => ({ Name }));
    return { name: name + ".csv", text: tableDumpToCsv({ fields, rows, extraColumns }), type: "text/csv" };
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
  if (mode.MCSA === 10 && db2Bytes) {
    const { byName: offseason } = parseDb08TableDirectory(db2Bytes);
    const decodeOffseason = (name) => decode(name, db2Bytes, offseason, layout.offseasonTables[name]);
    const prospects = decodeOffseason("RCPT");
    if (prospects.length) {
      const offseasonYear = decodeOffseason("RCYR").find((row) => row.SEYR === season.SEYR);
      if (!offseasonYear?.SEWN) throw new Error("The save has no active offseason recruiting week.");
      const files = [
        toCsv("TEAM", decode("TEAM"), layout.tables.TEAM),
        toCsv("RCPT", prospects, layout.offseasonTables.RCPT),
        toCsv("RCPR", decodeOffseason("RCPR"), layout.offseasonTables.RCPR),
        toCsv("RCWK", decodeOffseason("RCWK"), layout.offseasonTables.RCWK),
      ];
      if (byName.has("TRAN")) files.push(toCsv("TRAN", decode("TRAN"), layout.tables.TRAN));
      return { progress: { ...progress, recruitingWeek: offseasonYear.SEWN }, files };
    }
  }
  if (db2Bytes || mode.MCSA === 8 || mode.MCSA === 10) {
    return { progress, deferred: true };
  }
  if (mode.MCSA !== 3) {
    throw new Error("This dynasty phase is unsupported. Try importing a saved preseason or in-season snapshot.");
  }

  const files = [];
  for (const tableName of Object.keys(layout.tables)) {
    if (tableName === "SEAI" || tableName === "MOIN" || tableName === "TRAN") continue;
    if (tableName === "MRCT" && !byName.has(tableName)) continue;
    const rows = decode(tableName);
    const extraColumns = tableName === "PLAY" ? ["FirstName", "LastName"] : [];
    if (tableName === "PLAY") {
      for (const row of rows) Object.assign(row, decodeNameFromPlayRow(row));
    }
    files.push(toCsv(tableName, rows, layout.tables[tableName], extraColumns));
  }
  return { progress, files };
}
