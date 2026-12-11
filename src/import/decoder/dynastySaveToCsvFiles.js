import { decodeNameFromPlayRow, tableDumpToCsv } from "../tdbCsvBridge.js";
import { buildDynastyHomeExtras } from "./dynastyHomeExtras.js";
import { decodeTableWithLayout } from "./decodeWithLayout.js";
import { extractDb08ChunksFromDynastySave } from "./extractDynastyDb.js";
import { parseDb08TableDirectory, sliceDb08TableBytes } from "./db08.js";
import { getScheduledPostseasonEvents } from "../../domain/games/postseasonMeta.js";
import { buildSchoolProfiles } from "../../domain/games/schoolProfile.js";
import { impactPlayerIds } from "../../domain/players/playerRosterIds.js";
import { isSeniorBowlTeam } from "../../domain/games/gameResults.js";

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

  let recruitingWeek = null;
  let recruitingFiles = null;
  let classRankingFile = null;
  const offseasonDirectory = db2Bytes ? parseDb08TableDirectory(db2Bytes).byName : new Map();
  if (offseasonDirectory.has("RCTC") && layout.offseasonTables.RCTC) {
    const rows = decode("RCTC", db2Bytes, offseasonDirectory, layout.offseasonTables.RCTC);
    if (rows.length) classRankingFile = toCsv("RCTC", rows, layout.offseasonTables.RCTC);
  }
  if (db2Bytes && mode.MCSA === 10) {
    const decodeOffseason = (name) => {
      const fields = layout.offseasonTables[name];
      if (!offseasonDirectory.has(name) || !fields) throw new Error("Missing offseason table " + name);
      return decode(name, db2Bytes, offseasonDirectory, fields);
    };
    const offseasonYear = decodeOffseason("RCYR").find((row) => row.SEYR === season.SEYR);
    const week = Number(offseasonYear?.SEWN);
    if (Number.isSafeInteger(week) && week > 0) {
      recruitingWeek = week;
      recruitingFiles = [
        toCsv("RCPT", decodeOffseason("RCPT"), layout.offseasonTables.RCPT),
        toCsv("RCPR", decodeOffseason("RCPR"), layout.offseasonTables.RCPR),
        toCsv("RCWK", decodeOffseason("RCWK"), layout.offseasonTables.RCWK),
      ];
      if (byName.has("TRAN")) recruitingFiles.push(toCsv("TRAN", decode("TRAN"), layout.tables.TRAN));
    }
  }

  const phaseName = mode.MCSA === 8
    ? "offseason"
    : mode.MCSA === 10
      ? (recruitingWeek == null ? "offseason" : "recruiting")
      : mode.MCSA === 3
        ? (season.SEWN === 0 ? "preseason" : "season")
        : "unknown";
  const progress = {
    seasonIndex: season.SEYR,
    week: season.SEWN,
    regularSeasonWeeks: season.SERW,
    honorsAvailable: season.SEWN > season.SERW,
    dynastyPhase: { mcsa: mode.MCSA, mpsa: mode.MPSA, name: phaseName },
  };
  const scheduleRows = decode("SCHD");
  const bowlRows = decode("BOWL");
  progress.postseasonEvents = getScheduledPostseasonEvents(bowlRows, scheduleRows, isSeniorBowlTeam);

  const optional = (table) => byName.has(table) && layout.tables[table] ? decode(table) : undefined;
  const extras = new Map();
  const files = [];
  for (const tableName of Object.keys(layout.tables)) {
    if (["SEAI", "MOIN", "MCOV", "INJY", "WQTS", "PLAC", "STAD", "TRAN"].includes(tableName)) continue;
    // MRCT is reset while DB2 carries the active offseason recruiting board.
    // Its transitional rows reuse recruit IDs, so they are not a valid season
    // recruit snapshot for import.
    if (tableName === "MRCT" && (!byName.has(tableName) || recruitingWeek != null)) continue;
    const rows = tableName === "SCHD" ? scheduleRows : tableName === "BOWL" ? bowlRows : decode(tableName);
    const extraColumns = tableName === "PLAY" ? ["FirstName", "LastName"] : [];
    if (tableName === "PLAY") {
      for (const row of rows) Object.assign(row, decodeNameFromPlayRow(row));
    }
    if (["TEAM", "PLAY", "PRLU"].includes(tableName)) extras.set(tableName, rows);
    files.push(toCsv(tableName, rows, layout.tables[tableName], extraColumns));
  }
  progress.schoolProfiles = buildSchoolProfiles(extras.get("TEAM") ?? [], optional("STAD"));
  const activePlayerIds = new Set((extras.get("PLAY") ?? []).filter((player) => player.PTYP !== 3).map((player) => player.PGID));
  progress.impactPlayersByTeam = Object.fromEntries((extras.get("TEAM") ?? []).flatMap((team) => {
    const ids = impactPlayerIds(team);
    return ids ? [[team.TGID, ids.filter((id) => activePlayerIds.has(id))]] : [];
  }));
  Object.assign(progress, buildDynastyHomeExtras({
    covers: optional("MCOV"), injuries: optional("INJY"), quarters: optional("WQTS"), accomplishments: optional("PLAC"),
    schedule: scheduleRows, bowls: bowlRows, teams: extras.get("TEAM") ?? [],
    players: extras.get("PLAY") ?? [], ratings: extras.get("PRLU") ?? [],
  }));
  if (classRankingFile) files.push(classRankingFile);
  if (recruitingFiles) {
    return { progress: { ...progress, recruitingWeek }, files: [...files, ...recruitingFiles] };
  }
  return { progress, files };
}
