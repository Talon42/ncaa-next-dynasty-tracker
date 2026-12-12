import { fbsSeedsByKey } from "../domain/records/fbsRecordCatalog";
import { schoolRecordBaselineYear, watchPlayerRecords } from "../domain/records/playerRecords";
import { recordMarksForRefresh } from "../services/playerRecordService";
import { gameBoxSlot, mergeGameBoxScore } from "../domain/games/gameBoxScores";
import Papa from "papaparse";
import { mergeInjuryEditions, mergeMagazineEditions, mergePollSnapshot, nextInjurySnapshot } from "./magazineArchive.js";
import { db, getDynasty } from "../database/db";
import { ensureCoachQuotesForSeason } from "../services/coachQuotes";
import { upsertTeamLogosFromSeasonTeams } from "../services/logoService";
import { computeCoachCareerBases } from "../domain/coaches/coachRecords";
import { rebuildLatestSnapshotsForDynasty } from "../database/latestSnapshots";
import { buildPrluLurtByLuvl, prluLurtFromLuvl } from "../domain/recruiting/prlu";
import { decodeRecruitRating, mergeMissingRecruitRatings, RECRUIT_RATING_FIELDS } from "../domain/recruiting/recruitRatings";
import { getDynastyImportPlan, getDynastySaveYear } from "./dynastyProgress";
import { countCompletedGamesByTeam, hasCompletedNationalChampionship, hasSeasonGameResult, isAssignedMatchup, isSeniorBowlPlayerId, isSeniorBowlTeam, withBowlMetadata } from "../domain/games/gameResults";
import { kickoffMinutesFromSave } from "../domain/games/kickoffTime";
import { buildSeasonBowlNameMap, getCfpRound, getScheduledPostseasonEvents } from "../domain/games/postseasonMeta";
import { calcTeamIdFromPgid } from "../domain/players/playerRosterIds";
import { archiveInSeasonCommitments, offseasonCommitmentWeeks } from "../domain/recruiting/weeklyRecruitCommitments";
import { loadRecruitLookups, OFFSEASON_RECRUIT_TABLES, readRecruitInterest, RECRUIT_FIELDS, recruitingTeamId, TRANSFER_FIELDS } from "../domain/recruiting/recruiting";
import { decodeWeight } from "../domain/players/playerMeasurements";
import { calculateRecruitTendencyFromRatings, reconstructRecruitRatings } from "../domain/recruiting/recruitTendency";
import { correctRecruitingClassScores } from "../domain/recruiting/recruitingClassScores";
import { dynastySeasonToRecruitingClassYear } from "../domain/recruiting/recruitingClassYear";
import { reconcilePlayerRecruitingCaliber } from "../services/playerRecruitingCaliber";
import { getConferenceName, isFbsConferenceName } from "../domain/games/conferences";
import { buildLoadedSaveStatus } from "../dynasty/dynastyStatus";

const OSPA_AWARDS = new Map([
  [0, "Heisman Memorial Trophy"],
  [1, "Maxwell Award"],
  [2, "Chuck Bednarik Award"],
  [3, "Davey O'Brien Award"],
  [4, "Doak Walker Award"],
  [5, "Fred Biletnikoff Award"],
  [6, "John Mackey Award"],
  [7, "Outland Trophy"],
  [8, "Rimington Trophy"],
  [9, "Lombardi Award"],
  [10, "Dick Butkus Award"],
  [11, "Jim Thorpe Award"],
  [12, "Lou Groza Award"],
  [13, "Ray Guy Award"],
  [14, "Paul Hornung Award"],
]);

function parseCsvText(text) {
  const res = Papa.parse(text, { header: true, skipEmptyLines: true });
  if (res.errors?.length) throw new Error(res.errors[0]?.message || "CSV parse error");
  return res.data;
}

function normalizeFieldKey(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function requireColumns(rows, required, label) {
  if (!rows.length) throw new Error(`${label} has no rows.`);
  const cols = Object.keys(rows[0] || {});
  const missing = required.filter((c) => !cols.includes(c));
  if (missing.length) throw new Error(`${label} missing required columns: ${missing.join(", ")}`);
}

function requireColumnsLoose(rows, required, label) {
  if (!rows.length) throw new Error(`${label} has no rows.`);
  const cols = Object.keys(rows[0] || {}).map((c) => normalizeFieldKey(c));
  const missing = required.filter((c) => !cols.includes(normalizeFieldKey(c)));
  if (missing.length) throw new Error(`${label} missing required columns: ${missing.join(", ")}`);
}

function requireColumnsLooseFromFields(fields, required, label) {
  if (!fields?.length) throw new Error(`${label} has no rows.`);
  const cols = fields.map((c) => normalizeFieldKey(c));
  const missing = required.filter((c) => !cols.includes(normalizeFieldKey(c)));
  if (missing.length) throw new Error(`${label} missing required columns: ${missing.join(", ")}`);
}

function findHeaderByNormalized(fields, key) {
  const target = normalizeFieldKey(key);
  if (!target) return null;
  return (fields || []).find((field) => normalizeFieldKey(field) === target) || null;
}

function getTypeFromName(fileName) {
  const m = fileName.match(/([A-Za-z0-9]{4})\.csv$/i);
  return m ? m[1].toUpperCase() : null;
}

function normId(x) {
  const s = String(x ?? "").trim();
  const n = Number(s);
  return Number.isFinite(n) ? String(Math.trunc(n)) : s;
}

function normalizeTeamId(x) {
  const v = normId(x);
  if (!v || v === "0") return null;
  return v;
}

function gameKey({ week, homeTgid, awayTgid }) {
  return `${week}|${homeTgid}|${awayTgid}`;
}

function compareArchivedResults(archivedGames, incomingGames) {
  const incomingByMatchup = new Map(incomingGames.filter(hasSeasonGameResult).map((game) => [gameKey(game), game]));
  let changed = 0;
  let removed = 0;
  for (const game of archivedGames.filter(hasSeasonGameResult)) {
    const incoming = incomingByMatchup.get(gameKey(game));
    if (!incoming) removed += 1;
    else if (Number(game.homeScore) !== incoming.homeScore || Number(game.awayScore) !== incoming.awayScore) changed += 1;
  }
  return { changed, removed };
}

function isSeniorBowlPlayer(row) {
  return isSeniorBowlPlayerId(getRowValue(row, "PGID")) ||
    isSeniorBowlTeam(row.TGID ?? row.tgid);
}

function toNumberOrNull(v) {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function parseRowWithNumbers(row) {
  const out = {};
  for (const [k, v] of Object.entries(row || {})) {
    const key = String(k ?? "").trim();
    if (!key) continue;
    const s = String(v ?? "").trim();
    if (!s) {
      out[key] = null;
      continue;
    }
    const n = Number(s);
    out[key] = Number.isFinite(n) ? n : s;
  }
  return out;
}

function parseCsvFileStream(file, { label, requiredColumns, onRow, onHeaders, allowEmpty }) {
  return new Promise((resolve, reject) => {
    let rowCount = 0;
    let checkedHeaders = false;
    let settled = false;
    const timeout = setTimeout(() => finish(new Error(`${label} parsing timed out. Try importing again.`)), 60_000);

    function finish(error) {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      if (error) reject(error);
      else resolve();
    }

    const checkHeaders = (fields) => {
      if (checkedHeaders) return;
      if (requiredColumns?.length && (!allowEmpty || fields.length)) {
        requireColumnsLooseFromFields(fields, requiredColumns, label);
      }
      onHeaders?.(fields);
      checkedHeaders = true;
    };

    const config = {
      header: true,
      skipEmptyLines: true,
      worker: true,
      chunk: (results, parser) => {
        if (settled) {
          parser.abort();
          return;
        }
        try {
          if (results.errors?.length) throw new Error(results.errors[0].message || "CSV parse error");
          checkHeaders(results.meta?.fields || []);
          for (const row of results.data) onRow(row);
          rowCount += results.data.length;
        } catch (error) {
          finish(error);
          parser.abort();
        }
      },
      complete: (results) => {
        if (settled) return;
        try {
          checkHeaders(results?.meta?.fields || []);
          if (!rowCount && !allowEmpty) throw new Error(`${label} has no rows.`);
          finish();
        } catch (error) {
          finish(error);
        }
      },
      error: finish,
    };
    try {
      Papa.parse(file, config);
    } catch (error) {
      finish(error);
    }
  });
}

function getRowValue(row, key) {
  if (!row) return null;
  if (row[key] !== undefined) return row[key];
  const target = normalizeFieldKey(key);
  if (!target) return null;
  const found = Object.keys(row).find((k) => normalizeFieldKey(k) === target);
  return found ? row[found] : null;
}

function toLowerKeyMap(row) {
  const lc = {};
  for (const [k, v] of Object.entries(row || {})) {
    const key = normalizeFieldKey(k);
    if (!key) continue;
    if (lc[key] === undefined) lc[key] = v;
  }
  return lc;
}

function getRowValueFast(row, lc, key) {
  if (row[key] !== undefined) return row[key];
  return lc[normalizeFieldKey(key)];
}

function normalizeNamePart(value) {
  return String(value ?? "").trim().toLowerCase();
}

function isOffensiveLinePosition(value) {
  const n = Number(value);
  return n === 5 || n === 6 || n === 7 || n === 8 || n === 9;
}

function dedupeCoachRows(rows) {
  const seen = new Map();
  for (const row of rows || []) {
    const ccid = String(row.CCID ?? "").trim();
    const first = String(row.CLFN ?? "").trim();
    const last = String(row.CLLN ?? "").trim();
    const nameKey = `${first}|${last}`.toLowerCase();

    if (!ccid) {
      if (!nameKey || nameKey === "|") continue;
      const key = `name:${nameKey}`;
      if (!seen.has(key)) seen.set(key, row);
      continue;
    }

    const key = `ccid:${ccid}|${nameKey}`;
    const existing = seen.get(key);
    if (!existing) {
      seen.set(key, row);
      continue;
    }

    const existingTgid = String(existing.TGID ?? "").trim();
    const currentTgid = String(row.TGID ?? "").trim();
    const existingUnassigned = !existingTgid || existingTgid === "511";
    const currentUnassigned = !currentTgid || currentTgid === "511";

    if (existingUnassigned && !currentUnassigned) {
      seen.set(key, row);
    }
  }
  return Array.from(seen.values());
}

function buildPlayerNameKey(info) {
  const parts = [
    normalizeNamePart(info.firstName),
    normalizeNamePart(info.lastName),
    normalizeNamePart(info.hometown),
  ];

  const hasAny = parts.some((p) => p);
  return hasAny ? parts.join("|") : null;
}

function mergeRecoveredStatGroup(archived, recovered, gamesKey, gamesPlayed) {
  const archivedGames = archived[gamesKey] ?? 0;
  if (!(gamesPlayed >= archivedGames)) return null;
  if (gamesPlayed === archivedGames && !Object.keys(recovered).some((key) =>
    recovered[key] != null && recovered[key] !== archived[key])) return null;
  // Keep known archived values when this source omits a field, while accepting explicit zeros.
  const merged = { ...recovered };
  for (const key of Object.keys(recovered)) {
    if (recovered[key] == null && archived[key] != null) merged[key] = archived[key];
  }
  return { ...merged, [gamesKey]: gamesPlayed };
}

function addPlayerStatRows(accumulator, rowsByType, matches = () => true) {
  const addByType = {
    PSOF: accumulator.addOffenseRow,
    PSDE: accumulator.addDefenseRow,
    PSKI: accumulator.addKickingRow,
    PSKP: accumulator.addReturnRow,
    PSOL: accumulator.addOffensiveLineRow,
  };
  for (const [table, rows] of Object.entries(rowsByType)) {
    for (const row of rows) {
      if (matches(row) && !isSeniorBowlPlayer(row)) addByType[table](row);
    }
  }
}

function createPlayerStatsAccumulator({
  dynastyId,
  seasonYear,
  seasonIndex,
  prluLurtByLuvl,
  existingIdentitiesByNameKey,
  identityByUid,
  currentSeasonByPgid,
  priorSeasonByPgid,
  priorSeasonByUid,
  teamGamesByTgid,
  historicalPlayers,
}) {
  const playByPgid = new Map();
  const statsByPgid = new Map();

  const ensure = (pgid) => {
    let entry = statsByPgid.get(pgid);
    if (!entry) {
      const base = playByPgid.get(pgid) || {};
      entry = {
        pgid,
        tgid: base.tgid ?? null,
        gpOff: null,
        gpDef: null,
        gpKick: null,
        gpRet: null,
        gpOl: null,
        hasOffRow: false,
        hasDefRow: false,
        hasKickRow: false,
        hasRetRow: false,
        hasOlRow: false,
        off: {},
        def: {},
        kick: {},
        ret: {},
        ol: {},
      };
      statsByPgid.set(pgid, entry);
    }
    return entry;
  };

  const addStat = (target, key, value) => {
    const n = toNumberOrNull(value);
    if (n == null) return;
    target[key] = (target[key] ?? 0) + n;
  };

  const addPlayRow = (row) => {
    const pgid = normId(getRowValue(row, "PGID"));
    if (!pgid) return;

      const info = {
        pgid,
        tgid: normalizeTeamId(getRowValue(row, "TGID")) || calcTeamIdFromPgid(pgid),
        firstName: String(getRowValue(row, "FirstName") ?? "").trim(),
        lastName: String(getRowValue(row, "LastName") ?? "").trim(),
        hometown: String(getRowValue(row, "RCHD") ?? "").trim(),
        height: toNumberOrNull(getRowValue(row, "PHGT")),
        weight: decodeWeight(toNumberOrNull(getRowValue(row, "PWGT"))),
        jersey: toNumberOrNull(getRowValue(row, "PJEN")),
        position: toNumberOrNull(getRowValue(row, "PPOS")),
        classYear: toNumberOrNull(getRowValue(row, "PYER")),
        overall: toNumberOrNull(getRowValue(row, "POVR")),
        prideStickers: toNumberOrNull(getRowValue(row, "PRST")),
        pten: toNumberOrNull(getRowValue(row, "PTEN")),
        pacc: prluLurtFromLuvl(getRowValue(row, "PACC"), prluLurtByLuvl),
        pagi: prluLurtFromLuvl(getRowValue(row, "PAGI"), prluLurtByLuvl),
        pawr: prluLurtFromLuvl(getRowValue(row, "PAWR"), prluLurtByLuvl),
        pcar: prluLurtFromLuvl(getRowValue(row, "PCAR"), prluLurtByLuvl),
        pbtk: prluLurtFromLuvl(getRowValue(row, "PBTK"), prluLurtByLuvl),
        pcth: prluLurtFromLuvl(getRowValue(row, "PCTH"), prluLurtByLuvl),
        pinj: prluLurtFromLuvl(getRowValue(row, "PINJ"), prluLurtByLuvl),
        pjmp: prluLurtFromLuvl(getRowValue(row, "PJMP"), prluLurtByLuvl),
        pkac: prluLurtFromLuvl(getRowValue(row, "PKAC"), prluLurtByLuvl),
        pkpr: prluLurtFromLuvl(getRowValue(row, "PKPR"), prluLurtByLuvl),
        ppbk: prluLurtFromLuvl(getRowValue(row, "PPBK"), prluLurtByLuvl),
        prbk: prluLurtFromLuvl(getRowValue(row, "PRBK"), prluLurtByLuvl),
        pspd: prluLurtFromLuvl(getRowValue(row, "PSPD"), prluLurtByLuvl),
        psta: prluLurtFromLuvl(getRowValue(row, "PSTA"), prluLurtByLuvl),
        pstr: prluLurtFromLuvl(getRowValue(row, "PSTR"), prluLurtByLuvl),
        ptak: prluLurtFromLuvl(getRowValue(row, "PTAK"), prluLurtByLuvl),
        ptha: prluLurtFromLuvl(getRowValue(row, "PTHA"), prluLurtByLuvl),
        pthp: prluLurtFromLuvl(getRowValue(row, "PTHP"), prluLurtByLuvl),
        povr: prluLurtFromLuvl(getRowValue(row, "POVR"), prluLurtByLuvl),
        redshirt: toNumberOrNull(getRowValue(row, "PRSD")),
        skin: toNumberOrNull(getRowValue(row, "PSKI")),
        faceShape: toNumberOrNull(getRowValue(row, "PFGM")),
        faceId: toNumberOrNull(getRowValue(row, "PFMP")),
      };

    playByPgid.set(pgid, info);
    const entry = ensure(pgid);
    if (info.tgid) entry.tgid = info.tgid;
  };

  const shouldIncludeSeasonRow = (row, lc) => {
    const seyr = toNumberOrNull(getRowValueFast(row, lc, "SEYR"));
    if (seyr == null) return true;
    return Number.isFinite(seasonIndex) ? seyr === seasonIndex : true;
  };

  const addOffenseRow = (row) => {
    const lc = toLowerKeyMap(row);
    if (!shouldIncludeSeasonRow(row, lc)) return;
    const pgid = normId(getRowValueFast(row, lc, "PGID"));
    if (!pgid) return;
    const entry = ensure(pgid);
    const sgmp = toNumberOrNull(getRowValueFast(row, lc, "SGMP"));
    if (sgmp != null) entry.gpOff = entry.gpOff == null ? sgmp : Math.max(entry.gpOff, sgmp);
    entry.hasOffRow = true;

    const tgid =
      normalizeTeamId(getRowValueFast(row, lc, "TGID")) || calcTeamIdFromPgid(pgid);
    if (!entry.tgid && tgid) entry.tgid = tgid;

    addStat(entry.off, "passComp", getRowValueFast(row, lc, "sacm"));
    addStat(entry.off, "passAtt", getRowValueFast(row, lc, "saat"));
    addStat(entry.off, "passYds", getRowValueFast(row, lc, "saya"));
    addStat(entry.off, "passTd", getRowValueFast(row, lc, "satd"));
    addStat(entry.off, "passInt", getRowValueFast(row, lc, "sain"));
    addStat(entry.off, "passSacks", getRowValueFast(row, lc, "sasa"));

    addStat(entry.off, "rushAtt", getRowValueFast(row, lc, "suat"));
    addStat(entry.off, "rushYds", getRowValueFast(row, lc, "suya"));
    addStat(entry.off, "rushTd", getRowValueFast(row, lc, "sutd"));
    addStat(entry.off, "rushFum", getRowValueFast(row, lc, "sufu"));
    addStat(entry.off, "rushYac", getRowValueFast(row, lc, "suyh"));
    addStat(entry.off, "rushBtk", getRowValueFast(row, lc, "subt"));
    addStat(entry.off, "rush20", getRowValueFast(row, lc, "su2y"));

    addStat(entry.off, "recvCat", getRowValueFast(row, lc, "scca"));
    addStat(entry.off, "recvYds", getRowValueFast(row, lc, "scya"));
    addStat(entry.off, "recvTd", getRowValueFast(row, lc, "sctd"));
    addStat(entry.off, "recvFum", getRowValueFast(row, lc, "sufu"));
    addStat(entry.off, "recvYac", getRowValueFast(row, lc, "scyc"));
    addStat(entry.off, "recvDrops", getRowValueFast(row, lc, "scdr"));
  };

  const addDefenseRow = (row) => {
    const lc = toLowerKeyMap(row);
    if (!shouldIncludeSeasonRow(row, lc)) return;
    const pgid = normId(getRowValueFast(row, lc, "PGID"));
    if (!pgid) return;
    const entry = ensure(pgid);
    const sgmp = toNumberOrNull(getRowValueFast(row, lc, "SGMP"));
    if (sgmp != null) entry.gpDef = entry.gpDef == null ? sgmp : Math.max(entry.gpDef, sgmp);
    entry.hasDefRow = true;

    const tgid =
      normalizeTeamId(getRowValueFast(row, lc, "TGID")) || calcTeamIdFromPgid(pgid);
    if (!entry.tgid && tgid) entry.tgid = tgid;

    addStat(entry.def, "tkl", getRowValueFast(row, lc, "sdta"));
    addStat(entry.def, "tfl", getRowValueFast(row, lc, "sdtl"));
    addStat(entry.def, "sack", getRowValueFast(row, lc, "slsk"));
    addStat(entry.def, "int", getRowValueFast(row, lc, "ssin"));
    addStat(entry.def, "pdef", getRowValueFast(row, lc, "sdpd"));
    addStat(entry.def, "ff", getRowValueFast(row, lc, "slff"));
    addStat(entry.def, "fr", getRowValueFast(row, lc, "slfr"));
    addStat(entry.def, "dtd", getRowValueFast(row, lc, "ssdt"));
    addStat(entry.def, "blk", getRowValueFast(row, lc, "slbl"));
    addStat(entry.def, "intYds", getRowValueFast(row, lc, "ssiy"));
    const intLongRaw = getRowValueFast(row, lc, "ssIR") ?? getRowValueFast(row, lc, "sslR");
    addStat(entry.def, "intLong", intLongRaw);
    addStat(entry.def, "safety", getRowValueFast(row, lc, "slsa"));
    addStat(entry.def, "fumYds", getRowValueFast(row, lc, "slfy"));
  };

  const addKickingRow = (row) => {
    const lc = toLowerKeyMap(row);
    if (!shouldIncludeSeasonRow(row, lc)) return;
    const pgid = normId(getRowValueFast(row, lc, "PGID"));
    if (!pgid) return;
    const entry = ensure(pgid);
    const sgmp = toNumberOrNull(getRowValueFast(row, lc, "SGMP"));
    if (sgmp != null) entry.gpKick = entry.gpKick == null ? sgmp : Math.max(entry.gpKick, sgmp);
    entry.hasKickRow = true;

    const tgid =
      normalizeTeamId(getRowValueFast(row, lc, "TGID")) || calcTeamIdFromPgid(pgid);
    if (!entry.tgid && tgid) entry.tgid = tgid;

    addStat(entry.kick, "fgm", getRowValueFast(row, lc, "skfm"));
    addStat(entry.kick, "fga", getRowValueFast(row, lc, "skfa"));
    addStat(entry.kick, "fgLong", getRowValueFast(row, lc, "skfL"));
    addStat(entry.kick, "xpm", getRowValueFast(row, lc, "skem"));
    addStat(entry.kick, "xpa", getRowValueFast(row, lc, "skea"));

    addStat(entry.kick, "puntAtt", getRowValueFast(row, lc, "spat"));
    addStat(entry.kick, "puntYds", getRowValueFast(row, lc, "spya"));
    addStat(entry.kick, "puntLong", getRowValueFast(row, lc, "splN"));
    addStat(entry.kick, "puntIn20", getRowValueFast(row, lc, "sppt"));
    addStat(entry.kick, "puntBlocked", getRowValueFast(row, lc, "spbl"));
  };

  const addReturnRow = (row) => {
    const lc = toLowerKeyMap(row);
    if (!shouldIncludeSeasonRow(row, lc)) return;
    const pgid = normId(getRowValueFast(row, lc, "PGID"));
    if (!pgid) return;
    const entry = ensure(pgid);
    const sgmp = toNumberOrNull(getRowValueFast(row, lc, "SGMP"));
    if (sgmp != null) entry.gpRet = entry.gpRet == null ? sgmp : Math.max(entry.gpRet, sgmp);
    entry.hasRetRow = true;

    const tgid =
      normalizeTeamId(getRowValueFast(row, lc, "TGID")) || calcTeamIdFromPgid(pgid);
    if (!entry.tgid && tgid) entry.tgid = tgid;

    addStat(entry.ret, "krAtt", getRowValueFast(row, lc, "srka"));
    addStat(entry.ret, "krYds", getRowValueFast(row, lc, "srky"));
    addStat(entry.ret, "krTd", getRowValueFast(row, lc, "srkt"));
    addStat(entry.ret, "krLong", getRowValueFast(row, lc, "srkL"));

    addStat(entry.ret, "prAtt", getRowValueFast(row, lc, "srpa"));
    addStat(entry.ret, "prYds", getRowValueFast(row, lc, "srpy"));
    addStat(entry.ret, "prTd", getRowValueFast(row, lc, "srpt"));
    addStat(entry.ret, "prLong", getRowValueFast(row, lc, "srpL"));
  };

  const addOffensiveLineRow = (row) => {
    const lc = toLowerKeyMap(row);
    if (!shouldIncludeSeasonRow(row, lc)) return;
    const pgid = normId(getRowValueFast(row, lc, "PGID"));
    if (!pgid) return;
    const entry = ensure(pgid);
    const sgmp = toNumberOrNull(getRowValueFast(row, lc, "SGMP") ?? getRowValueFast(row, lc, "sgmp"));
    if (sgmp != null) entry.gpOl = entry.gpOl == null ? sgmp : Math.max(entry.gpOl, sgmp);
    entry.hasOlRow = true;

    const tgid =
      normalizeTeamId(getRowValueFast(row, lc, "TGID")) || calcTeamIdFromPgid(pgid);
    if (!entry.tgid && tgid) entry.tgid = tgid;

    addStat(entry.ol, "pancakes", getRowValueFast(row, lc, "SOPA") ?? getRowValueFast(row, lc, "sopa"));
    addStat(entry.ol, "sacksAllowed", getRowValueFast(row, lc, "SOSA") ?? getRowValueFast(row, lc, "sosa"));
  };

  const finalize = () => {
    for (const pgid of playByPgid.keys()) {
      ensure(pgid);
    }

    const playerSeasonStats = [];
    const seasonIdentityMapRows = [];
    const newIdentities = [];
    const identityUpdates = new Map();
    const claimedUids = new Set();

    for (const entry of statsByPgid.values()) {
      const info = playByPgid.get(entry.pgid) || {};
      const teamGp = entry.tgid ? teamGamesByTgid.get(String(entry.tgid)) ?? 0 : 0;

      const gpOff = entry.hasOffRow
        ? Number.isFinite(entry.gpOff) && entry.gpOff > 0
          ? entry.gpOff
          : teamGp
        : 0;
      const gpDef = entry.hasDefRow
        ? Number.isFinite(entry.gpDef) && entry.gpDef > 0
          ? entry.gpDef
          : teamGp
        : 0;
      const gpSpec = (() => {
        if (entry.gpKick == null && entry.gpRet == null) return null;
        if (entry.gpKick == null) return entry.gpRet;
        if (entry.gpRet == null) return entry.gpKick;
        return Math.max(entry.gpKick, entry.gpRet);
      })();
      const resolvedGpSpec = entry.hasKickRow || entry.hasRetRow
        ? Number.isFinite(gpSpec) && gpSpec > 0
          ? gpSpec
          : teamGp
        : 0;
      const gpOl = entry.hasOlRow
        ? Number.isFinite(entry.gpOl) && entry.gpOl > 0
          ? entry.gpOl
          : teamGp
        : 0;

      const hasStat =
        (Number.isFinite(gpOff) && gpOff > 0) ||
        (Number.isFinite(gpDef) && gpDef > 0) ||
        (Number.isFinite(resolvedGpSpec) && resolvedGpSpec > 0) ||
        (Number.isFinite(gpOl) && gpOl > 0) ||
        Object.values(entry.off).some((v) => Number.isFinite(v) && v !== 0) ||
        Object.values(entry.def).some((v) => Number.isFinite(v) && v !== 0) ||
        Object.values(entry.kick).some((v) => Number.isFinite(v) && v !== 0) ||
        Object.values(entry.ret).some((v) => Number.isFinite(v) && v !== 0) ||
        Object.values(entry.ol).some((v) => Number.isFinite(v) && v !== 0);
      // Always include offensive line players in `playerSeasonStats` (roster/ratings),
      // even though they often have no counting stats rows in PSOF.

      const passComp = entry.off.passComp ?? null;
      const passAtt = entry.off.passAtt ?? null;
      const passYds = entry.off.passYds ?? null;
      const passTd = entry.off.passTd ?? null;
      const passInt = entry.off.passInt ?? null;
      const passSacks = entry.off.passSacks ?? null;

      const rushAtt = entry.off.rushAtt ?? null;
      const rushYds = entry.off.rushYds ?? null;
      const rushTd = entry.off.rushTd ?? null;
      const rushFum = entry.off.rushFum ?? null;
      const rushYac = entry.off.rushYac ?? null;
      const rushBtk = entry.off.rushBtk ?? null;
      const rush20 = entry.off.rush20 ?? null;

      const recvCat = entry.off.recvCat ?? null;
      const recvYds = entry.off.recvYds ?? null;
      const recvTd = entry.off.recvTd ?? null;
      const recvFum = entry.off.recvFum ?? null;
      const recvYac = entry.off.recvYac ?? null;
      const recvDrops = entry.off.recvDrops ?? null;

      const fgm = entry.kick.fgm ?? null;
      const fga = entry.kick.fga ?? null;
      const fgLong = entry.kick.fgLong ?? null;
      const xpm = entry.kick.xpm ?? null;
      const xpa = entry.kick.xpa ?? null;

      const puntAtt = entry.kick.puntAtt ?? null;
      const puntYds = entry.kick.puntYds ?? null;
      const puntLong = entry.kick.puntLong ?? null;
      const puntIn20 = entry.kick.puntIn20 ?? null;
      const puntBlocked = entry.kick.puntBlocked ?? null;

      const krAtt = entry.ret.krAtt ?? null;
      const krYds = entry.ret.krYds ?? null;
      const krTd = entry.ret.krTd ?? null;
      const krLong = entry.ret.krLong ?? null;
      const prAtt = entry.ret.prAtt ?? null;
      const prYds = entry.ret.prYds ?? null;
      const prTd = entry.ret.prTd ?? null;
      const prLong = entry.ret.prLong ?? null;

      const olPancakes = entry.ol.pancakes ?? null;
      const olSacksAllowed = entry.ol.sacksAllowed ?? null;

      const offense = {
        passComp, passAtt, passYds, passTd, passInt, passSacks,
        rushAtt, rushYds, rushTd, rushFum, rushYac, rushBtk, rush20,
        recvCat, recvYds, recvTd, recvFum, recvYac, recvDrops,
      };
      const defense = {
        defTkl: entry.def.tkl ?? null,
        defTfl: entry.def.tfl ?? null,
        defSack: entry.def.sack ?? null,
        defInt: entry.def.int ?? null,
        defPDef: entry.def.pdef ?? null,
        defFF: entry.def.ff ?? null,
        defFR: entry.def.fr ?? null,
        defDTD: entry.def.dtd ?? null,
        defBlk: entry.def.blk ?? null,
        defIntYds: entry.def.intYds ?? null,
        defIntLong: entry.def.intLong ?? null,
        defSafety: entry.def.safety ?? null,
        defFumYds: entry.def.fumYds ?? null,
      };
      const specialTeams = {
        fgm, fga, fgLong, xpm, xpa, puntAtt, puntYds, puntLong, puntIn20, puntBlocked,
        krAtt, krYds, krTd, krLong, prAtt, prYds, prTd, prLong,
      };
      const offensiveLine = { olPancakes, olSacksAllowed };

      if (historicalPlayers) {
        const archived = historicalPlayers.get(entry.pgid);
        if (!archived) continue;
        const recoveredGroups = [
          mergeRecoveredStatGroup(archived, offense, "gpOff", entry.gpOff),
          mergeRecoveredStatGroup(archived, defense, "gpDef", entry.gpDef),
          mergeRecoveredStatGroup(archived, specialTeams, "gpSpec", gpSpec),
          mergeRecoveredStatGroup(archived, offensiveLine, "gpOl", entry.gpOl),
        ].filter(Boolean);
        if (recoveredGroups.length) playerSeasonStats.push(Object.assign({}, archived, ...recoveredGroups));
        continue;
      }

      const nameKey = buildPlayerNameKey(info);
      const priorUid = priorSeasonByPgid.get(entry.pgid) || null;
      const currentUid = currentSeasonByPgid.get(entry.pgid);
      const currentIdentity = identityByUid.get(currentUid);
      let playerUid = currentIdentity && buildPlayerNameKey(currentIdentity) === nameKey && !claimedUids.has(currentUid)
        ? currentUid
        : null;

      const priorSeason = priorUid ? priorSeasonByUid.get(priorUid) || null : null;
      const targetYear = Number(info.classYear);
      const targetRedshirt = Number(info.redshirt);
      const isProgressionValid = (prev) => {
        if (!prev) return true;
        const prevYear = Number(prev.classYear);
        const prevRedshirt = Number(prev.redshirt);
        if (Number.isFinite(prevYear) && Number.isFinite(targetYear)) {
          if (targetYear < prevYear) return false;
        }
        if (Number.isFinite(prevRedshirt) && Number.isFinite(targetRedshirt)) {
          if (targetRedshirt < prevRedshirt) {
            if (!(prevRedshirt === 3 && targetRedshirt === 2)) return false;
          }
        }
        return true;
      };

      if (!playerUid && priorUid && !claimedUids.has(priorUid)) {
        if (!nameKey) {
          if (isProgressionValid(priorSeason)) playerUid = priorUid;
        } else {
          const priorIdentity = identityByUid.get(priorUid) || null;
          const priorKey = priorIdentity ? buildPlayerNameKey(priorIdentity) : null;
          if (priorKey && priorKey === nameKey && isProgressionValid(priorSeason)) {
            playerUid = priorUid;
          }
        }
      }

      if (!playerUid && nameKey) {
        const matches = (existingIdentitiesByNameKey.get(nameKey) || []).filter((uid) => !claimedUids.has(uid));
        if (matches.length) {
          const scored = matches
            .map((uid) => {
              const existing = identityByUid.get(uid) || null;
              const score = { uid, value: 0 };

              const targetPos = Number(info.position);
              const existingPos = Number(existing?.position);
              if (
                Number.isFinite(targetPos) &&
                Number.isFinite(existingPos) &&
                targetPos === existingPos
              ) {
                score.value += 2;
              }

              const prevSeason = priorSeasonByUid.get(uid) || null;
              if (isProgressionValid(prevSeason)) score.value += 1;

              const attrs = [
                ["skin", "skin"],
                ["faceShape", "faceShape"],
                ["faceId", "faceId"],
              ];
              for (const [a, b] of attrs) {
                const av = Number(info[a]);
                const bv = Number(existing?.[b]);
                if (Number.isFinite(av) && Number.isFinite(bv) && av === bv) {
                  score.value += 1;
                }
              }

              return score;
            })
            .sort((a, b) => b.value - a.value);

          if (scored.length) {
            const top = scored[0];
            const second = scored[1];
            if (top.value > 0 && (!second || top.value > second.value)) {
              playerUid = top.uid;
            }
          }
        }
      }

      if (!playerUid) {
        playerUid = crypto.randomUUID();
        if (nameKey) {
          const list = existingIdentitiesByNameKey.get(nameKey) || [];
          list.push(playerUid);
          existingIdentitiesByNameKey.set(nameKey, list);
        }
        newIdentities.push({
          dynastyId,
          playerUid,
          fingerprint: nameKey || `pgid:${entry.pgid}|season:${seasonYear}`,
          firstName: info.firstName ?? "",
          lastName: info.lastName ?? "",
          hometown: info.hometown ?? "",
          height: info.height ?? null,
          weight: info.weight ?? null,
          position: info.position ?? null,
          redshirt: info.redshirt ?? null,
          skin: info.skin ?? null,
          faceShape: info.faceShape ?? null,
          faceId: info.faceId ?? null,
        });
      } else {
        const existing = identityByUid.get(playerUid) || null;
        if (existing) {
          const nextHeight = Number.isFinite(info.height) ? info.height : existing.height ?? null;
          const nextWeight = Number.isFinite(info.weight) ? info.weight : existing.weight ?? null;
          const changed = nextHeight !== (existing.height ?? null) || nextWeight !== (existing.weight ?? null);
          if (changed) {
            identityUpdates.set(playerUid, {
              ...existing,
              height: nextHeight,
              weight: nextWeight,
            });
          }
        }
      }

      claimedUids.add(playerUid);
      seasonIdentityMapRows.push({
        dynastyId,
        seasonYear,
        pgid: entry.pgid,
        playerUid,
      });

      const seasonTgid = info.tgid ?? entry.tgid ?? null;

      playerSeasonStats.push({
        dynastyId,
        seasonYear,
        pgid: entry.pgid,
        playerUid,
        tgid: seasonTgid,
        gpOff,
        gpDef,
        gpSpec: resolvedGpSpec,
        gpOl,
        jersey: info.jersey ?? null,
        position: info.position ?? null,
        classYear: info.classYear ?? null,
        overall: info.overall ?? null,
        redshirt: info.redshirt ?? null,
        prideStickers: info.prideStickers ?? null,
        pten: info.pten ?? null,

        pacc: info.pacc ?? null,
        pagi: info.pagi ?? null,
        pawr: info.pawr ?? null,
        pcar: info.pcar ?? null,
        pbtk: info.pbtk ?? null,
        pcth: info.pcth ?? null,
        pinj: info.pinj ?? null,
        pjmp: info.pjmp ?? null,
        pkac: info.pkac ?? null,
        pkpr: info.pkpr ?? null,
        ppbk: info.ppbk ?? null,
        prbk: info.prbk ?? null,
        pspd: info.pspd ?? null,
        psta: info.psta ?? null,
        pstr: info.pstr ?? null,
        ptak: info.ptak ?? null,
        ptha: info.ptha ?? null,
        pthp: info.pthp ?? null,
        povr: info.povr ?? null,

        ...offense,
        ...defense,
        ...specialTeams,
        ...offensiveLine,
      });
    }

    return {
      playerSeasonStats,
      seasonIdentityMapRows,
      newIdentities,
      identityUpdates: Array.from(identityUpdates.values()),
    };
  };

  return {
    addPlayRow,
    addOffenseRow,
    addDefenseRow,
    addKickingRow,
    addReturnRow,
    addOffensiveLineRow,
    finalize,
  };
}

function collectSeyrValuesFromRows(rows) {
  const values = [];
  for (const row of rows || []) {
    const lc = toLowerKeyMap(row);
    const seyr = toNumberOrNull(getRowValueFast(row, lc, "SEYR"));
    if (!Number.isFinite(seyr)) continue;
    values.push(seyr);
  }
  return values;
}

function pickSeasonIndexFromSeyr({ seasonYear, dynastyStartYear, rowsByType, seyrHeaderByType } = {}) {
  const year = Number(seasonYear);
  if (!Number.isFinite(year)) return { seasonIndex: null, inferredStartYear: null, usedFallback: false };

  // `SEYR` is a 0-based season index within the dynasty/save.
  // If the dynasty has a startYear, then SEYR for a given seasonYear is fixed as:
  //   expectedIndex = seasonYear - startYear
  // This matters for overwriting older seasons (e.g. reimport 2025 => SEYR=0 even if later seasons exist).
  const expectedIndex = Number.isFinite(Number(dynastyStartYear))
    ? year - Number(dynastyStartYear)
    : null;

  const allSeyr = [];
  for (const rows of Object.values(rowsByType || {})) {
    allSeyr.push(...collectSeyrValuesFromRows(rows));
  }

  if (!allSeyr.length) return { seasonIndex: expectedIndex, inferredStartYear: null, usedFallback: false };

  const seyrSet = new Set(allSeyr);
  const unique = Array.from(seyrSet.values()).filter((v) => Number.isFinite(v));

  if (Number.isFinite(expectedIndex)) {
    if (seyrSet.has(expectedIndex)) {
      return { seasonIndex: expectedIndex, inferredStartYear: null, usedFallback: false };
    }

    if (unique.length === 1) {
      // Per-season exports sometimes only include one SEYR value; accept it but mark fallback.
      return { seasonIndex: unique[0], inferredStartYear: null, usedFallback: true };
    }

    const detail = Object.entries(rowsByType || {})
      .map(([type, rows]) => {
        const vals = Array.from(new Set(collectSeyrValuesFromRows(rows))).sort((a, b) => a - b);
        const header = seyrHeaderByType?.[type];
        const headerLabel = header ? `SEYR header "${header}"` : "SEYR header missing";
        return vals.length ? `${type}: ${vals.join(", ")} (${headerLabel})` : `${type}: (no SEYR values found, ${headerLabel})`;
      })
      .join(" | ");
    throw new Error(
      `Season ${year} maps to SEYR=${expectedIndex} (startYear=${dynastyStartYear}), but the selected files contain SEYR values: ${unique
        .slice()
        .sort((a, b) => a - b)
        .join(", ")}. (${detail}) Pick the correct season year for this dynasty file, or adjust the dynasty start year so SEYR=0 matches the dynasty's first season.`
    );
  }

  if (unique.length === 1) {
    return {
      seasonIndex: unique[0],
      inferredStartYear: Number.isFinite(expectedIndex) ? null : year - unique[0],
      usedFallback: Number.isFinite(expectedIndex) && expectedIndex !== unique[0],
    };
  }

  const maxSeyr = Math.max(...unique);
  if (!Number.isFinite(maxSeyr)) return { seasonIndex: expectedIndex, inferredStartYear: null, usedFallback: false };

  return {
    seasonIndex: maxSeyr,
    inferredStartYear: Number.isFinite(expectedIndex) ? null : year - maxSeyr,
    usedFallback: Number.isFinite(expectedIndex) && expectedIndex !== maxSeyr,
  };
}

function buildSeasonHonors({ dynastyId, year, allAmericans, awardCandidates, playerUidByPgid, identities, historical }) {
  const allAmericanRows = allAmericans.flatMap(({ pgid, cgid, ttyp, seyr, ppos }) => {
    const playerUid = playerUidByPgid.get(pgid);
    return playerUid ? [{ dynastyId, seasonYear: year, playerUid, pgid, cgid, ttyp, seyr, ppos }] : [];
  });

  const candidatesByAward = new Map();
  for (const candidate of awardCandidates) {
    const candidates = candidatesByAward.get(candidate.poat) ?? [];
    candidates.push(candidate);
    candidatesByAward.set(candidate.poat, candidates);
  }

  const awardRows = [];
  for (const [poat, candidates] of candidatesByAward) {
    const awardName = OSPA_AWARDS.get(poat);
    if (!awardName) continue;
    // A retained history table may have lost its winners, so require an explicit winning rank there.
    const winnerRank = historical || candidates.some(({ poar }) => poar === 0)
      ? 0 : Math.min(...candidates.map(({ poar }) => poar));
    for (const { pgid, poar } of candidates) {
      if (poar !== winnerRank) continue;
      const playerUid = playerUidByPgid.get(pgid);
      if (!playerUid) continue;
      const identity = identities.get(playerUid);
      awardRows.push({
        dynastyId, seasonYear: year, playerUid, pgid,
        firstName: identity?.firstName ?? "", lastName: identity?.lastName ?? "",
        awardKey: String(poat), awardName, poat, poar,
      });
    }
  }
  return { allAmericanRows, awardRows };
}

// Reads prior archive rows and prepares merges. All recovered rows are written with the refresh transaction.
async function prepareRetainedHistory({ dynasty, plan, playerSeasonStats, playRows, statRowsByType, allAmericans, awardCandidates, identities }) {
  const incomingByPgid = new Map(playerSeasonStats.map((row) => [row.pgid, row]));
  const incomingNameByPgid = new Map(playRows.map((row) => [normId(getRowValue(row, "PGID")), buildPlayerNameKey({
    firstName: getRowValue(row, "FirstName"),
    lastName: getRowValue(row, "LastName"),
    hometown: getRowValue(row, "RCHD"),
  })]));
  const recovered = [];
  for (const [yearKey, coverage] of Object.entries(plan.coverage)) {
    const year = Number(yearKey);
    if (coverage.status !== "partial" || year >= plan.year) continue;
    const scope = { dynastyId: dynasty.id, seasonYear: year };
    const archivedPlayers = await db.playerSeasonStats.where(scope).toArray();
    const historicalPlayers = new Map();
    for (const archived of archivedPlayers) {
      const incoming = incomingByPgid.get(archived.pgid);
      const identity = identities.get(archived.playerUid);
      if (!incoming || incoming.playerUid !== archived.playerUid || !identity?.firstName || !identity.lastName ||
          incomingNameByPgid.get(archived.pgid) !== buildPlayerNameKey(identity) ||
          !archived.tgid || incoming.tgid !== archived.tgid ||
          !Number.isInteger(archived.classYear) || !Number.isInteger(incoming.classYear)) continue;
      const progression = incoming.classYear - archived.classYear;
      if (progression < 0 || progression > plan.year - year) continue;
      historicalPlayers.set(archived.pgid, archived);
    }
    if (!historicalPlayers.size) continue;

    const seasonIndex = year - dynasty.startYear;
    const accumulator = createPlayerStatsAccumulator({
      dynastyId: dynasty.id, seasonYear: year, seasonIndex, historicalPlayers, teamGamesByTgid: new Map(),
    });
    addPlayerStatRows(accumulator, statRowsByType, (row) =>
      toNumberOrNull(getRowValue(row, "SEYR")) === seasonIndex && historicalPlayers.has(normId(getRowValue(row, "PGID")))
    );
    const { playerSeasonStats: recoveredStats } = accumulator.finalize();
    const { allAmericanRows, awardRows } = buildSeasonHonors({
      dynastyId: dynasty.id, year, historical: true, identities,
      playerUidByPgid: new Map([...historicalPlayers].map(([pgid, row]) => [pgid, row.playerUid])),
      allAmericans: allAmericans.filter((row) =>
        row.seyr === seasonIndex && row.cgid != null && Number.isFinite(row.ttyp) && Number.isFinite(row.ppos)
      ),
      awardCandidates: awardCandidates.filter((row) => row.seyr === seasonIndex),
    });

    const aaKey = ({ playerUid, cgid, ttyp }) => `${playerUid}|${cgid}|${ttyp}`;
    const aaTable = db.playerAllAmericans2 ?? db.playerAllAmericans;
    const [savedAllAmericans, savedAwards] = await Promise.all([
      allAmericanRows.length ? aaTable.where(scope).toArray() : [],
      awardRows.length ? db.playerAwards.where(scope).toArray() : [],
    ]);
    const aaKeys = new Set(savedAllAmericans.map(aaKey));
    const awardKeys = new Set(savedAwards.map((row) => String(row.awardKey)));
    const recoveredAllAmericans = allAmericanRows.filter((row) => !aaKeys.has(aaKey(row)));
    const recoveredAwards = awardRows.filter((row) => !awardKeys.has(row.awardKey));
    if (recoveredStats.length || recoveredAllAmericans.length || recoveredAwards.length) {
      recovered.push({ year, recoveredStats, recoveredAllAmericans, recoveredAwards });
    }
  }
  return recovered;
}


async function importOffseasonRecruiting(dynasty, byType, progress) {
  const { id: dynastyId } = dynasty;
  const year = getDynastySaveYear(dynasty, progress.seasonIndex);
  const week = progress.recruitingWeek;
  if (!Number.isSafeInteger(week) || week < 1) throw new Error("The save has an invalid recruiting week.");

  const teams = [];
  const prospects = [];
  const recruitingById = new Map();
  const inSeasonIds = new Set();
  const recruitingWeekRows = [];
  const transferTeamById = new Map();

  async function readTable(name, fields, onRow) {
    if (!byType[name]) throw new Error(`Missing offseason recruiting table ${name}.`);
    await parseCsvFileStream(byType[name], {
      label: name,
      requiredColumns: fields,
      allowEmpty: ["TEAM", "TRAN", "RCWK", "RCPT", "RCPR"].includes(name),
      onRow: (row) => onRow(
        (field) => String(getRowValue(row, field) ?? "").trim(),
        (field) => toNumberOrNull(getRowValue(row, field)),
      ),
    });
  }

  await readTable("TEAM", ["TGID", "TDNA", "TMNA", "CGID"], (value, number) => {
    const tgid = recruitingTeamId(number("TGID"));
    if (tgid != null) teams.push({
      tgid,
      tdna: value("TDNA"),
      tmna: value("TMNA"),
      tmab: value("TSNA"),
      cgid: number("CGID"),
    });
  });
  const eligibleTeamIds = new Set(teams.map((team) => team.tgid));
  await readTable("RCPR", OFFSEASON_RECRUIT_TABLES.RCPR, (_, number) => {
    const prid = number("PRID");
    if (!Number.isInteger(prid) || prid < 0 || recruitingById.has(prid)) {
      throw new Error("RCPR contains an invalid or duplicate recruit ID.");
    }
    recruitingById.set(prid, {
      committedTeamId: recruitingTeamId(number("PTCM")),
      interestedTeams: readRecruitInterest(number, { offseason: true, eligibleTeamIds }),
    });
  });
  const prluRows = [];
  await readTable("PRLU", ["LUVL", "LURT"], (_, number) => {
    prluRows.push({ LUVL: number("LUVL"), LURT: number("LURT") });
  });
  const prluLurtByLuvl = buildPrluLurtByLuvl(prluRows);
  await readTable("RCWK", OFFSEASON_RECRUIT_TABLES.RCWK, (_, number) => {
    // Week zero records are commitments carried forward from the in-season board.
    const prid = number("PRID");
    const week = number("RCWK");
    if (week === 0) inSeasonIds.add(prid);
    else recruitingWeekRows.push({ prid, week, committed: number("RCCM") === 1,
      teamId: recruitingTeamId(number("TGID")) });
  });
  if (byType.TRAN) {
    await readTable("TRAN", TRANSFER_FIELDS, (_, number) => {
      const prid = number("PGID");
      const tgid = recruitingTeamId(number("PTID"));
      if (prid >= 21000 && tgid != null) transferTeamById.set(prid, tgid);
    });
  }
  const prospectIds = new Set();
  await readTable("RCPT", OFFSEASON_RECRUIT_TABLES.RCPT, (value, number) => {
    const prid = number("PRID");
    const recruiting = recruitingById.get(prid);
    if (!recruiting || prospectIds.has(prid)) throw new Error("RCPT and RCPR have mismatched recruit IDs.");
    prospectIds.add(prid);
    const transfer = prid >= 21000;
    const stars = number("RCCB");
    prospects.push({
      dynastyId,
      seasonYear: year,
      prid,
      firstName: value("PFNA"),
      lastName: value("PLNA"),
      position: number("PPOS"),
      overall: number("POVR"),
      overallRating: decodeRecruitRating(number("POVR"), prluLurtByLuvl),
      ratings: Object.fromEntries(RECRUIT_RATING_FIELDS.map((field) => [
        field, decodeRecruitRating(number(field), prluLurtByLuvl),
      ])),
      athlete: number("RATH") === 1,
      positionRank: number("RCRK"),
      pten: number("PTEN"),
      height: number("PHGT"),
      weight: decodeWeight(number("PWGT")),
      hometownId: number("RCHD"),
      stateId: number("STID"),
      stars: Number.isInteger(stars) ? stars : null,
      inSeason: !transfer && inSeasonIds.has(prid),
      transfer,
      transferFrom: transfer ? transferTeamById.get(prid) ?? null : null,
      committed: recruiting.committedTeamId != null,
      ...recruiting,
    });
  });
  if (prospectIds.size !== recruitingById.size) throw new Error("RCPT and RCPR have mismatched recruit IDs.");

  const preservation = await db.transaction("rw", db.offseasonRecruits, db.dynasties, async () => {
    const current = await db.dynasties.get(dynastyId);
    if (!current || current.startYear !== dynasty.startYear || current.archiveRevision !== dynasty.archiveRevision) {
      throw new Error("The dynasty changed during import. Click Refresh Dynasty again.");
    }
    const offseasonRecruiting = { ...current.offseasonRecruiting };
    const currentBoardRows = await db.offseasonRecruits.where("[dynastyId+seasonYear]").equals([dynastyId, year]).count();
    const archivedWeek = Number(offseasonRecruiting[year]?.week ?? 0);
    if (
      archivedWeek > week ||
      (prospects.length === 0 && currentBoardRows > 0) ||
      teams.length === 0
    ) {
      let backfilledRecruitRatings = 0;
      if (archivedWeek > week && prospects.length && currentBoardRows && teams.length) {
        const existingRows = await db.offseasonRecruits.where("[dynastyId+seasonYear]").equals([dynastyId, year]).toArray();
        const upgradedRows = mergeMissingRecruitRatings(existingRows, prospects);
        if (upgradedRows.length) {
          await db.offseasonRecruits.bulkPut(upgradedRows);
          backfilledRecruitRatings = upgradedRows.length;
        }
      }
      const isCurrentSave = current.currentYear == null || year >= Number(current.currentYear) ||
        year >= Number(current.lastDynastyImport?.seasonYear);
      if (progress.dynastyPhase && isCurrentSave) {
        await db.dynasties.update(dynastyId, {
          dynastyPhase: { ...progress.dynastyPhase, importedAt: new Date().toISOString() },
          loadedSaveStatus: buildLoadedSaveStatus(progress, year, { previous: current.loadedSaveStatus, isEligibleGame: hasSeasonGameResult }),
          ...(backfilledRecruitRatings ? { archiveRevision: crypto.randomUUID() } : {}),
        });
      } else if (backfilledRecruitRatings) {
        await db.dynasties.update(dynastyId, { archiveRevision: crypto.randomUUID() });
      }
      return { preserved: true, backfilledRecruitRatings };
    }
    await db.offseasonRecruits.where("[dynastyId+seasonYear]").equals([dynastyId, year]).delete();
    await db.offseasonRecruits.bulkPut(prospects);
    offseasonRecruiting[year] = { week, teams, commitmentWeeks: offseasonCommitmentWeeks(
      prospects, recruitingWeekRows, week, eligibleTeamIds,
    ) };
    const isCurrentSave = current.currentYear == null || year >= Number(current.currentYear) ||
      year >= Number(current.lastDynastyImport?.seasonYear);
    await db.dynasties.update(dynastyId, {
      offseasonRecruiting,
      ...(progress.dynastyPhase && isCurrentSave ? {
        dynastyPhase: { ...progress.dynastyPhase, importedAt: new Date().toISOString() },
        loadedSaveStatus: buildLoadedSaveStatus(progress, year, { previous: current.loadedSaveStatus, isEligibleGame: hasSeasonGameResult }),
      } : {}),
    });
    return { preserved: false, backfilledRecruitRatings: 0 };
  });
  await reconcilePlayerRecruitingCaliber({ dynastyId, classYear: year + 1 });
  return { dynastyId, seasonYear: year, preservedRecruiting: preservation.preserved,
    backfilledRecruitRatings: preservation.backfilledRecruitRatings };
}

async function importRecruitingClassRankings(dynasty, byType, seasonYear, progress) {
  if (!byType.RCTC) return { archived: false, reason: "missing-table" };
  const teamIds = new Set();
  const rows = [];
  const starFields = ["RC1S", "RC2S", "RC3S", "RC4S", "RC5S"];
  const validInteger = (value, { nonnegative = false } = {}) =>
    Number.isSafeInteger(value) && (!nonnegative || value >= 0);

  await parseCsvFileStream(byType.TEAM, {
    label: "TEAM",
    requiredColumns: ["TGID", "CGID"],
    onRow: (row) => {
      const tgid = recruitingTeamId(toNumberOrNull(getRowValue(row, "TGID")));
      const cgid = toNumberOrNull(getRowValue(row, "CGID"));
      if (tgid != null && isFbsConferenceName(getConferenceName(cgid))) teamIds.add(tgid);
    },
  });
  await parseCsvFileStream(byType.RCTC, {
    label: "RCTC",
    requiredColumns: ["TGID", "RCTC", ...starFields, "RCT1", "RVRP"],
    allowEmpty: true,
    onRow: (row) => {
      const read = (field) => toNumberOrNull(getRowValue(row, field));
      rows.push({
        tgid: recruitingTeamId(read("TGID")),
        totalCommitments: read("RCTC"),
        starCounts: starFields.map(read),
        classAverageHundredths: read("RCT1"),
        recruitingPointsHundredths: read("RVRP"),
      });
    },
  });

  // RCTC ranks FBS teams; TEAM also contains FCS schools. Requiring a complete FBS
  // match prevents empty, partial, or transitional tables from replacing an archive.
  if (!teamIds.size || rows.length !== teamIds.size) return { archived: false, reason: "incomplete-snapshot" };
  const seenTeams = new Set();
  for (const row of rows) {
    if (row.tgid == null || !teamIds.has(row.tgid) || seenTeams.has(row.tgid) ||
        !validInteger(row.totalCommitments, { nonnegative: true }) ||
        !row.starCounts.every((count) => validInteger(count, { nonnegative: true })) ||
        row.starCounts.reduce((sum, count) => sum + count, 0) !== row.totalCommitments ||
        !validInteger(row.classAverageHundredths, { nonnegative: true }) ||
        !validInteger(row.recruitingPointsHundredths)) {
      return { archived: false, reason: "invalid-snapshot" };
    }
    seenTeams.add(row.tgid);
  }
  if (seenTeams.size !== teamIds.size) return { archived: false, reason: "incomplete-snapshot" };
  if (rows.reduce((sum, row) => sum + row.totalCommitments, 0) === 0) {
    return { archived: false, reason: "empty-snapshot" };
  }

  const existingSnapshots = await db.recruitingClassRankings.where("dynastyId").equals(dynasty.id).toArray();
  const sourceFields = ["totalCommitments", "oneStarCommitments", "twoStarCommitments", "threeStarCommitments",
    "fourStarCommitments", "fiveStarCommitments", "classAverageHundredths", "originalRecruitingPointsHundredths"];
  const sourceByTgid = new Map(rows.map((row) => [row.tgid, row]));
  for (const existingYear of [...new Set(existingSnapshots.map((row) => row.seasonYear))]) {
    const snapshot = existingSnapshots.filter((row) => row.seasonYear === existingYear);
    if (snapshot.length !== rows.length || snapshot.some((saved) => {
      const incoming = sourceByTgid.get(saved.tgid);
      return !incoming || sourceFields.some((field) => {
        const incomingField = field === "originalRecruitingPointsHundredths"
          ? incoming.recruitingPointsHundredths
          : incoming[field];
        return saved[field] !== incomingField;
      });
    })) continue;
    return { archived: false, preservedClassYear: existingYear, count: snapshot.length };
  }

  const classYear = dynastySeasonToRecruitingClassYear(seasonYear);
  const classRows = rows.map(({ starCounts, ...row }) => ({
    dynastyId: dynasty.id,
    seasonYear: classYear,
    ...row,
    oneStarCommitments: starCounts[0],
    twoStarCommitments: starCounts[1],
    threeStarCommitments: starCounts[2],
    fourStarCommitments: starCounts[3],
    fiveStarCommitments: starCounts[4],
  }));
  const archivedRows = correctRecruitingClassScores(classRows);
  await db.transaction("rw", db.recruitingClassRankings, db.dynasties, async () => {
    const current = await db.dynasties.get(dynasty.id);
    if (!current || current.startYear !== dynasty.startYear || current.archiveRevision !== dynasty.archiveRevision) {
      throw new Error("The dynasty changed during import. Click Refresh Dynasty again.");
    }
    await db.recruitingClassRankings.where("[dynastyId+seasonYear]")
      .equals([dynasty.id, classYear]).delete();
    await db.recruitingClassRankings.bulkPut(archivedRows);
  });
  return { archived: true, count: archivedRows.length };
}

export async function importSeasonBatch({ dynastyId, seasonYear, files, options } = {}) {
  const dynasty = await getDynasty(dynastyId);
  if (!dynasty) throw new Error("No active dynasty selected.");

  const progress = options?.dynastyProgress;
  let postseasonEvents = progress?.postseasonEvents ?? [];
  const byType = {};
  for (const f of files ?? []) {
    const t = getTypeFromName(f.name);
    if (t) byType[t] = f;
  }
  if (progress?.recruitingWeek != null) {
    const seasonProgress = { ...progress };
    delete seasonProgress.recruitingWeek;
    const seasonResult = await importSeasonBatch({
      dynastyId,
      seasonYear,
      files,
      options: { ...options, dynastyProgress: seasonProgress },
    });
    if (seasonResult.cancelled) return seasonResult;
    const currentDynasty = await getDynasty(dynastyId);
    return importOffseasonRecruiting(currentDynasty, byType, progress);
  }

  const plan = progress ? await getDynastyImportPlan(dynasty, progress) : null;
  const year = plan?.year ?? Number(seasonYear);
  if (!Number.isFinite(year)) throw new Error("Season year must be a number.");
  const recruitingClassArchive = await importRecruitingClassRankings(dynasty, byType, year, progress);
  const recordPhaseWithoutSeasonWrites = async ({ archivePolls = false } = {}) => {
    // A complete season is protected from reimport, but older databases may
    // lack kickoff metadata. Only fill missing values on identical game slots.
    const kickoffUpdates = [];
    if (plan?.archivedComplete && !plan.stale && byType.SCHD) {
      const slot = ({ week, sgnm, homeTgid, awayTgid }) => `${week}:${sgnm}:${homeTgid}:${awayTgid}`;
      const missing = new Map(plan.archivedGames.filter((game) => game.kickoffMinutes === undefined &&
        isAssignedMatchup(game) && !game.isExhibition).map((game) => [slot(game), game]));
      if (missing.size) {
        const incoming = new Map();
        await parseCsvFileStream(byType.SCHD, {
          label: "SCHD", requiredColumns: ["SEWN", "SGNM", "GHTG", "GATG"],
          onRow: (row) => {
            const key = slot({ week: toNumberOrNull(row.SEWN), sgnm: toNumberOrNull(row.SGNM),
              homeTgid: normId(row.GHTG), awayTgid: normId(row.GATG) });
            if (!missing.has(key)) return;
            const minutes = kickoffMinutesFromSave(getRowValue(row, "GTOD"));
            incoming.set(key, incoming.has(key) ? null : minutes);
          },
        });
        for (const [key, minutes] of incoming) {
          if (minutes == null) continue;
          const { week, homeTgid, awayTgid } = missing.get(key);
          kickoffUpdates.push({ key: [dynastyId, year, week, homeTgid, awayTgid], changes: { kickoffMinutes: minutes } });
        }
      }
    }
    const boxUpdates = (plan?.archivedGames ?? []).flatMap((game) => {
      const boxScore = mergeGameBoxScore(game, game, progress?.gameBoxScores?.[gameBoxSlot(game)], { preserve: true });
      return boxScore && boxScore !== game.boxScore ? [{
        key: [dynastyId, year, game.week, game.homeTgid, game.awayTgid], changes: { boxScore },
      }] : [];
    });
    await db.transaction("rw", db.dynasties, db.coaches, db.teamSeasons, db.games, async () => {
      const current = await db.dynasties.get(dynastyId);
      if (!current || current.startYear !== dynasty.startYear || current.archiveRevision !== dynasty.archiveRevision ||
          current.lastDynastyImport?.id !== dynasty.lastDynastyImport?.id) {
        throw new Error("The archive changed during import. Click Refresh Dynasty again to review the save.");
      }
      if (kickoffUpdates.length) await db.games.bulkUpdate(kickoffUpdates);
      if (boxUpdates.length) {
        await db.games.bulkUpdate(boxUpdates);
        await db.dynasties.update(dynastyId, { recordHistoryRevision: crypto.randomUUID() });
      }
      if (plan?.archivedComplete && !plan.stale && (progress?.schoolProfiles || progress?.impactPlayersByTeam)) {
        const savedTeams = await db.teamSeasons.where({ dynastyId, seasonYear: year }).toArray();
        const schoolUpdates = savedTeams.flatMap((team) => {
          const schoolProfile = progress.schoolProfiles?.[team.tgid];
          const impactPlayerPgids = progress.impactPlayersByTeam?.[team.tgid];
          const changes = {
            ...(!team.schoolProfile && schoolProfile ? { schoolProfile } : {}),
            ...(team.impactPlayerPgids == null && impactPlayerPgids ? { impactPlayerPgids } : {}),
          };
          return Object.keys(changes).length ? [{ key: [dynastyId, year, team.tgid], changes }] : [];
        });
        if (schoolUpdates.length) await db.teamSeasons.bulkUpdate(schoolUpdates);
      }
      const magazineEditions = mergeMagazineEditions(current.magazineEditions, year, progress?.magazineCovers, { preserve: true });
      const dynastyPolls = archivePolls
        ? mergePollSnapshot(current.dynastyPolls, year, progress, { preserve: true }) : current.dynastyPolls;
      const injuryEditions = mergeInjuryEditions(current.injuryEditions, year, progress, current.injurySnapshot,
        { preserve: Boolean(plan?.stale || plan?.historical) });
      if (progress?.dynastyPhase) {
        const isCurrentSave = current.currentYear == null || year >= Number(current.currentYear) ||
          year >= Number(current.lastDynastyImport?.seasonYear);
        const [savedCoaches, savedTeams, savedGames] = isCurrentSave ? await Promise.all([
          db.coaches.where("[dynastyId+seasonYear]").equals([dynastyId, year]).toArray(),
          db.teamSeasons.where("[dynastyId+seasonYear]").equals([dynastyId, year]).toArray(),
          db.games.where("[dynastyId+seasonYear]").equals([dynastyId, year]).toArray(),
        ]) : [[], [], []];
        await db.dynasties.update(dynastyId, {
          ...(magazineEditions !== current.magazineEditions ? { magazineEditions } : {}),
          ...(injuryEditions !== current.injuryEditions ? { injuryEditions } : {}),
          ...(dynastyPolls !== current.dynastyPolls ? { dynastyPolls } : {}),
          ...(isCurrentSave ? {
            dynastyPhase: { ...progress.dynastyPhase, importedAt: new Date().toISOString() },
            ...(!plan?.historical && !plan?.stale && Array.isArray(progress.notableInjuries) ?
              { injurySnapshot: nextInjurySnapshot(current.injurySnapshot, year, progress) } : {}),
            loadedSaveStatus: buildLoadedSaveStatus(progress, year, {
              coaches: savedCoaches, teams: savedTeams, games: savedGames,
              previous: current.loadedSaveStatus, postseasonEvents, isEligibleGame: hasSeasonGameResult,
            }),
          } : {}),
        });
      }
    });
  };
  if (plan?.stale || plan?.archivedComplete) {
    await recordPhaseWithoutSeasonWrites({ archivePolls: true });
    return {
      dynastyId,
      seasonYear: year,
      recruitingClassArchive,
      preservedArchivedSeason: Boolean(plan?.archivedComplete),
      preservedNewerSnapshot: Boolean(plan?.stale),
      teams: 0,
      games: 0,
    };
  }
  if (!files?.length) throw new Error("Import data is missing.");

  const runMaintenance = options?.runMaintenance !== false;

  const requiredTypes = [
    "TEAM",
    "SCHD",
    "TSSE",
    "BOWL",
    "COCH",
    "PRLU",
    "PLAY",
    "PSOF",
    "PSDE",
    "PSKI",
    "PSKP",
    ...(progress ? ["PSOL"] : []),
    "AAPL",
    "OSPA",
  ];
  const missingTypes = requiredTypes.filter((t) => !byType[t]);
  if (missingTypes.length) {
    throw new Error(`Missing required import tables: ${missingTypes.join(", ")}.`);
  }

  const teamRows = [];
  const schdRows = [];
  const tsseRows = [];
  const bowlRows = [];
  const cochRowsRaw = [];
  const prluRowsRaw = [];

  await parseCsvFileStream(byType.TEAM, {
    label: "TEAM",
    requiredColumns: ["TGID", "CGID", "TDNA", "TMNA", "TMPR"],
    onRow: (row) => teamRows.push(row),
  });

  await parseCsvFileStream(byType.SCHD, {
    label: "SCHD",
    requiredColumns: ["GATG", "GHTG", "GASC", "GHSC", "SEWN", "SGNM", ...(progress ? ["GSTA"] : [])],
    onRow: (row) => schdRows.push(row),
  });

  await parseCsvFileStream(byType.TSSE, {
    label: "TSSE",
    requiredColumns: ["TGID"],
    allowEmpty: Boolean(progress),
    onRow: (row) => tsseRows.push(row),
  });

  await parseCsvFileStream(byType.BOWL, {
    label: "BOWL",
    requiredColumns: ["SEWN", "SGNM", "BNME"],
    allowEmpty: Boolean(progress),
    onRow: (row) => bowlRows.push(row),
  });

  await parseCsvFileStream(byType.COCH, {
    label: "COCH",
    requiredColumns: [
      "CCID",
      "CLFN",
      "CLLN",
      "TGID",
      "CFUC",
      "CPRE",
      "CCPO",
      "CTOP",
      "CSWI",
      "CSLO",
      "CPID",
      "CDST",
      "COST",
    ],
    onRow: (row) => cochRowsRaw.push(row),
  });

  const cochRows = dedupeCoachRows(cochRowsRaw);

  await parseCsvFileStream(byType.PRLU, {
    label: "PRLU",
    requiredColumns: ["LUVL", "LURT"],
    onRow: (row) => prluRowsRaw.push(row),
  });
  const prluLurtByLuvl = buildPrluLurtByLuvl(prluRowsRaw);

  const recruits = [];

  if (byType.MRCT) {
    const { names, measurements, tendencyRatings } = await loadRecruitLookups();
    const prospectIds = new Set();
    await parseCsvFileStream(byType.MRCT, {
      label: "MRCT",
      requiredColumns: RECRUIT_FIELDS,
      allowEmpty: true,
      onRow: (row) => {
        const number = (field) => toNumberOrNull(getRowValue(row, field));
        const prid = number("PRID");
        if (!Number.isInteger(prid) || prid < 0 || prospectIds.has(prid)) {
          throw new Error("MRCT contains an invalid or duplicate recruit ID.");
        }
        prospectIds.add(prid);
        const templateId = number("SPSL");
        const reconstructed = reconstructRecruitRatings(tendencyRatings[templateId], number, prluLurtByLuvl);
        const [height, encodedWeight] = measurements[templateId] ?? [];
        recruits.push({
          dynastyId,
          seasonYear: year,
          prid,
          firstName: names[number("FSPN")]?.[0] || "",
          lastName: names[number("LSPN")]?.[1] || "",
          position: number("PPOS"),
          pten: reconstructed ? calculateRecruitTendencyFromRatings(reconstructed.position, reconstructed.ratings) : null,
          ratings: reconstructed?.ratings ?? null,
          height: height ?? null,
          weight: decodeWeight(encodedWeight),
          hometownId: number("RCHD"),
          stateId: number("STID"),
          overall: number("POVR"),
          overallRating: decodeRecruitRating(number("POVR"), prluLurtByLuvl),
          stage: number("MSTG"),
          committed: number("RCCM") === 1,
          interestedTeams: readRecruitInterest(number),
        });
      },
    });
  }

  const teamSeasons = teamRows.map((r) => ({
    dynastyId,
    seasonYear: year,
    tgid: normId(r.TGID),
    cgid: normId(r.CGID), // conference id (season snapshot; supports realignment)
    ttyp: toNumberOrNull(r.TTYP),
    tdna: String(r.TDNA ?? "").trim(),
    tmna: String(r.TMNA ?? "").trim(),
    tsna: String(r.TSNA ?? "").trim(),
    tmab: String(getRowValue(r, "TMAB") ?? "").trim(),
    tmpr: (() => {
      const n = Number(String(r.TMPR ?? "").trim());
      return Number.isFinite(n) ? n : null;
    })(),
    tcrk: toNumberOrNull(r.TCRK ?? r.tcrk),
    ocap: toNumberOrNull(r.OCAP ?? r.ocap),
    dcap: toNumberOrNull(r.DCAP ?? r.dcap),
    ...(progress?.impactPlayersByTeam?.[normId(r.TGID)] ? { impactPlayerPgids: progress.impactPlayersByTeam[normId(r.TGID)] } : {}),
    ...(progress?.schoolProfiles?.[normId(r.TGID)] ? { schoolProfile: progress.schoolProfiles[normId(r.TGID)] } : {}),
  }));

  const teams = teamSeasons.map((t) => ({ dynastyId, tgid: t.tgid }));

  const bowlGames = bowlRows.map((row) => ({
    dynastyId,
    seasonYear: year,
    sewn: toNumberOrNull(row.SEWN),
    sgnm: toNumberOrNull(row.SGNM),
    bnme: String(row.BNME ?? "").trim(),
  }));
  const bowlByKey = buildSeasonBowlNameMap(bowlGames);
  postseasonEvents = getScheduledPostseasonEvents(bowlRows, schdRows, isSeniorBowlTeam);
  const teamIds = new Set(teams.map((team) => team.tgid));
  if (progress && (teamIds.size !== teams.length || !teamSeasons.some((team) => team.tdna && team.tmna))) {
    if (plan?.latest?.year === year || plan?.archivedGames.length) {
      await recordPhaseWithoutSeasonWrites();
      return { dynastyId, seasonYear: year, preservedArchivedSeason: true, teams: 0, games: 0 };
    }
    throw new Error("The dynasty save does not contain a valid team list.");
  }
  const previousGameBoxes = new Map((plan?.archivedGames ?? []).map((game) => [gameBoxSlot(game), game]));
  const games = schdRows.flatMap((r) => {
    const week = Number(String(r.SEWN ?? "").trim());
    const stage = Number(String(r.SGNM ?? "").trim());

    const gsta = toNumberOrNull(getRowValue(r, "GSTA"));
    const awayScore = toNumberOrNull(getRowValue(r, "GASC"));
    const homeScore = toNumberOrNull(getRowValue(r, "GHSC"));
    const homeTgid = normId(r.GHTG);
    const awayTgid = normId(r.GATG);
    // SCHD stores future (unplayed) games as 0-0. If we treat 0-0 as a real score, downstream pages
    // count those as ties. Use GSTA when present; otherwise fall back to "any non-zero score" logic.
    const played = progress
      ? gsta === 1 || gsta === 2
      : gsta != null
        ? Number(gsta) !== 0
        : awayScore != null && homeScore != null && (Number(awayScore) !== 0 || Number(homeScore) !== 0);

    const game = withBowlMetadata({
      dynastyId,
      seasonYear: year,
      week: Number.isFinite(week) ? week : 0,
      sgnm: Number.isFinite(stage) ? stage : null,
      homeTgid,
      awayTgid,
      kickoffMinutes: kickoffMinutesFromSave(getRowValue(r, "GTOD")),
      homeScore: played ? homeScore : null,
      awayScore: played ? awayScore : null,
    }, bowlByKey);
    if (progress) {
      const isDiscoveredCfpSlot = getCfpRound(game) != null &&
        ((homeTgid === "511" && teamIds.has(awayTgid)) || (awayTgid === "511" && teamIds.has(homeTgid)));
      if (!game.isExhibition && (homeTgid === "511" || awayTgid === "511") && !isDiscoveredCfpSlot) return [];
      if (![0, 1, 2].includes(gsta) || awayScore == null || homeScore == null) {
        throw new Error("The dynasty schedule contains an invalid game result. Save in-game and try again.");
      }
      if (!game.isExhibition && !isDiscoveredCfpSlot && (!teamIds.has(homeTgid) || !teamIds.has(awayTgid) || homeTgid === awayTgid)) {
        throw new Error("The dynasty schedule refers to an invalid matchup. Save in-game and try again.");
      }
    }
    const slot = gameBoxSlot(game);
    const boxScore = mergeGameBoxScore(game, previousGameBoxes.get(slot), progress?.gameBoxScores?.[slot]);
    return [boxScore ? { ...game, boxScore } : game];
  });
  if (progress && !games.length) {
    if (plan?.latest?.year === year || plan?.archivedGames.length) {
      await recordPhaseWithoutSeasonWrites();
      return { dynastyId, seasonYear: year, preservedArchivedSeason: true, teams: 0, games: 0 };
    }
    throw new Error("The dynasty save has no assigned games.");
  }

  const teamGamesByTgid = countCompletedGamesByTeam(games);

  const teamStats = tsseRows.filter((row) => !isSeniorBowlTeam(row.TGID)).map((r) => {
    const tgid = normId(r.TGID);

    // Copy every TSSE column except TGID into a stats object
    const stats = {};

    for (const [k, v] of Object.entries(r)) {
      if (k === "TGID") continue;

      const rawKey = String(k ?? "").trim();
      if (!rawKey) continue;

      const lowerKey = rawKey.toLowerCase();

      // Parse value (same logic you already have)
      const num = toNumberOrNull(v);
      let parsed;
      if (num !== null) parsed = num;
      else {
        const s = String(v ?? "").trim();
        parsed = s ? s : null;
      }

      // Store original header key (preserves case-sensitive keys like tsTy)
      stats[rawKey] = parsed;

      // Also store lowercase alias (supports your UI lookups and normalization)
      if (lowerKey !== rawKey) {
        stats[lowerKey] = parsed;
      }
    }

    return {
      dynastyId,
      seasonYear: year,
      tgid,
      ...stats,
    };
  });

  const assignedSlots = new Set(games.map((game) => `${game.week}|${game.sgnm}`));
  const importedBowls = progress ? bowlGames.filter((bowl) => assignedSlots.has(`${bowl.sewn}|${bowl.sgnm}`)) : bowlGames;
  for (const game of games) {
    if (!game.isExhibition) continue;
    const bowl = importedBowls.find((row) => row.sewn === game.week && row.sgnm === game.sgnm);
    if (bowl) {
      bowl.bnme = game.bowlName;
    } else {
      importedBowls.push({ dynastyId, seasonYear: year, sewn: game.week, sgnm: game.sgnm, bnme: game.bowlName });
    }
  }

  const coaches = cochRows.filter((row) => !isSeniorBowlTeam(row.TGID)).map((r) => ({
    dynastyId,
    seasonYear: year,
    ccid: normId(r.CCID),
    tgid: normId(r.TGID),
    firstName: String(r.CLFN ?? "").trim(),
    lastName: String(r.CLLN ?? "").trim(),
    cycd: toNumberOrNull(r.CYCD ?? r.cycd),
    isUser: Number(String(r.CFUC ?? "").trim()) === 1,
    hcPrestige: toNumberOrNull(r.CPRE),
    approval: toNumberOrNull(r.CCPO),
    storedTeamPrestige: toNumberOrNull(r.CTOP),
    seasonWins: toNumberOrNull(r.CSWI),
    seasonLosses: toNumberOrNull(r.CSLO),
    careerWins: toNumberOrNull(r.CCWI ?? r.ccwi),
    careerLosses: toNumberOrNull(r.CCLO ?? r.cclo),
    winningSeasons: toNumberOrNull(r.CCWS ?? r.ccws),
    top25Wins: toNumberOrNull(r.CTTW ?? r.cttw),
    top25Losses: toNumberOrNull(r.CTTL ?? r.cttl),
    conferenceTitles: toNumberOrNull(r.CCTW ?? r.cctw),
    nationalTitles: toNumberOrNull(r.CNTW ?? r.cntw),
    runPassTendency: toNumberOrNull(r.COTR ?? r.cotr),
    defenseRunPassTendency: toNumberOrNull(r.CDTR ?? r.cdtr),
    bowlWins: toNumberOrNull(r.CBLW ?? r.cblw),
    bowlLosses: toNumberOrNull(r.CBLL ?? r.cbll),
    contractYear: toNumberOrNull(r.CCYR ?? r.ccyr),
    contractLength: toNumberOrNull(r.CCFY ?? r.ccfy),
    playbookId: toNumberOrNull(r.CPID ?? r.cpid),
    baseDefenseId: toNumberOrNull(r.CDST ?? r.cdst),
    offenseTypeId: toNumberOrNull(r.COST ?? r.cost),
  }));

  const existingIdentityRows = await db.playerIdentities.where({ dynastyId }).toArray();
  const identityByUid = new Map(
    existingIdentityRows
      .map((r) => {
        const uid = String(r.playerUid ?? "").trim();
        return uid ? [uid, r] : null;
      })
      .filter(Boolean)
  );
  const existingIdentitiesByNameKey = new Map();
  for (const row of existingIdentityRows) {
    const key = buildPlayerNameKey(row);
    if (!key) continue;
    const list = existingIdentitiesByNameKey.get(key) || [];
    list.push(row.playerUid);
    existingIdentitiesByNameKey.set(key, list);
  }

  const priorSeasonYear = year - 1;
  const [priorSeasonRows, priorSeasonStats, currentSeasonRows] = await Promise.all([
    db.playerIdentitySeasonMap
      .where("[dynastyId+seasonYear]")
      .equals([dynastyId, priorSeasonYear])
      .toArray(),
    db.playerSeasonStats
      .where("[dynastyId+seasonYear]")
      .equals([dynastyId, priorSeasonYear])
      .toArray(),
    db.playerIdentitySeasonMap.where("[dynastyId+seasonYear]").equals([dynastyId, year]).toArray(),
  ]);
  const priorSeasonByPgid = new Map(
    priorSeasonRows
      .map((r) => {
        const pgid = String(r.pgid ?? "").trim();
        const uid = String(r.playerUid ?? "").trim();
        return pgid && uid ? [pgid, uid] : null;
      })
      .filter(Boolean)
  );
  const priorSeasonByUid = new Map(
    priorSeasonStats
      .map((r) => {
        const uid = String(r.playerUid ?? "").trim();
        return uid ? [uid, { classYear: r.classYear, redshirt: r.redshirt }] : null;
      })
      .filter(Boolean)
  );

  let playRows = [];
  await parseCsvFileStream(byType.PLAY, {
    label: "PLAY",
    requiredColumns: ["PGID", "FirstName", "LastName", "RCHD", ...(progress ? ["PTYP"] : [])],
    onRow: (row) => playRows.push(row),
  });
  if (progress) {
    // NCAA Next can retain graduated players whose PGIDs have been reassigned to active players.
    const activePgids = new Set(playRows.filter((row) => row.PTYP !== "3").map((row) => row.PGID));
    playRows = playRows.filter((row) => row.PTYP !== "3" || !activePgids.has(row.PGID));
    if (new Set(playRows.map((row) => row.PGID)).size !== playRows.length) {
      throw new Error("The dynasty save contains conflicting roster player IDs. Save in-game and try again.");
    }
  }

  const psofRowsRaw = [];
  const psdeRowsRaw = [];
  const pskiRowsRaw = [];
  const pskpRowsRaw = [];
  const psolRowsRaw = [];
  const seyrHeaderByType = {};

  await parseCsvFileStream(byType.PSOF, {
    label: "PSOF",
    allowEmpty: Boolean(progress),
    requiredColumns: ["PGID", "SEYR", "SGMP"],
    onHeaders: (fields) => {
      seyrHeaderByType.PSOF = findHeaderByNormalized(fields, "SEYR");
    },
    onRow: (row) => psofRowsRaw.push(row),
  });

  await parseCsvFileStream(byType.PSDE, {
    label: "PSDE",
    allowEmpty: Boolean(progress),
    requiredColumns: ["PGID", "SEYR", "SGMP"],
    onHeaders: (fields) => {
      seyrHeaderByType.PSDE = findHeaderByNormalized(fields, "SEYR");
    },
    onRow: (row) => psdeRowsRaw.push(row),
  });

  await parseCsvFileStream(byType.PSKI, {
    label: "PSKI",
    allowEmpty: Boolean(progress),
    requiredColumns: ["PGID", "SEYR", "SGMP"],
    onHeaders: (fields) => {
      seyrHeaderByType.PSKI = findHeaderByNormalized(fields, "SEYR");
    },
    onRow: (row) => pskiRowsRaw.push(row),
  });

  await parseCsvFileStream(byType.PSKP, {
    label: "PSKP",
    allowEmpty: Boolean(progress),
    requiredColumns: ["PGID", "SEYR", "SGMP"],
    onHeaders: (fields) => {
      seyrHeaderByType.PSKP = findHeaderByNormalized(fields, "SEYR");
    },
    onRow: (row) => pskpRowsRaw.push(row),
  });

  if (byType.PSOL) {
    await parseCsvFileStream(byType.PSOL, {
      label: "PSOL",
      allowEmpty: Boolean(progress),
      requiredColumns: ["PGID", "SEYR", "SGMP"],
      onHeaders: (fields) => {
        seyrHeaderByType.PSOL = findHeaderByNormalized(fields, "SEYR");
      },
      onRow: (row) => psolRowsRaw.push(row),
    });
  }

  const statRowsByType = {
    PSOF: psofRowsRaw,
    PSDE: psdeRowsRaw,
    PSKI: pskiRowsRaw,
    PSKP: pskpRowsRaw,
    PSOL: psolRowsRaw,
  };
  const picked = progress ?? pickSeasonIndexFromSeyr({
    seasonYear: year,
    dynastyStartYear: dynasty.startYear,
    rowsByType: statRowsByType,
    seyrHeaderByType,
  });
  const seasonIndex = picked.seasonIndex;

  const statsAccumulator = createPlayerStatsAccumulator({
    dynastyId,
    seasonYear: year,
    seasonIndex,
    prluLurtByLuvl,
    existingIdentitiesByNameKey,
    identityByUid,
    currentSeasonByPgid: new Map(currentSeasonRows.map((row) => [row.pgid, row.playerUid])),
    priorSeasonByPgid,
    priorSeasonByUid,
    teamGamesByTgid,
  });

  for (const row of playRows) if (!isSeniorBowlPlayer(row)) statsAccumulator.addPlayRow(row);
  addPlayerStatRows(statsAccumulator, statRowsByType);

  const { playerSeasonStats, seasonIdentityMapRows, newIdentities, identityUpdates } =
    statsAccumulator.finalize();
  const playerUidByPgid = new Map(
    seasonIdentityMapRows
      .map((r) => [String(r.pgid ?? "").trim(), String(r.playerUid ?? "").trim()])
      .filter(([pgid, uid]) => pgid && uid)
  );
  const identityByUidCombined = new Map(identityByUid);
  for (const identity of newIdentities) {
    const uid = String(identity.playerUid ?? "").trim();
    if (uid) identityByUidCombined.set(uid, identity);
  }
  const allAmericans = [];
  const awardCandidates = [];

  await parseCsvFileStream(byType.AAPL, {
    label: "AAPL",
    requiredColumns: ["CGID", "PGID", "TTYP", "SEYR", "PPOS"],
    allowEmpty: true,
    onRow: (row) => {
      const lc = toLowerKeyMap(row);
      const pgid = normId(getRowValueFast(row, lc, "PGID"));
      if (!pgid) return;
      allAmericans.push({
        pgid,
        cgid: normId(getRowValueFast(row, lc, "CGID")),
        ttyp: toNumberOrNull(getRowValueFast(row, lc, "TTYP")),
        seyr: toNumberOrNull(getRowValueFast(row, lc, "SEYR")),
        ppos: toNumberOrNull(getRowValueFast(row, lc, "PPOS")),
      });
    },
  });

  await parseCsvFileStream(byType.OSPA, {
    label: "OSPA",
    requiredColumns: ["PGID", "POAR", "POAT", "SEYR"],
    allowEmpty: true,
    onRow: (row) => {
      const lc = toLowerKeyMap(row);
      const seyr = toNumberOrNull(getRowValueFast(row, lc, "SEYR"));
      const pgid = normId(getRowValueFast(row, lc, "PGID"));
      const poar = toNumberOrNull(getRowValueFast(row, lc, "POAR"));
      const poat = toNumberOrNull(getRowValueFast(row, lc, "POAT"));
      if (!pgid || isSeniorBowlPlayerId(pgid) || ![seyr, poar, poat].every(Number.isFinite)) return;
      awardCandidates.push({ pgid, poar, poat, seyr });
    },
  });

  const honorsAvailable = !progress || progress.honorsAvailable;
  const { allAmericanRows, awardRows } = buildSeasonHonors({
    dynastyId, year, playerUidByPgid, identities: identityByUidCombined,
    allAmericans: honorsAvailable ? allAmericans.filter((row) =>
      row.seyr == null || !Number.isFinite(seasonIndex) || row.seyr === seasonIndex
    ) : [],
    awardCandidates: honorsAvailable ? awardCandidates.filter((row) =>
      !Number.isFinite(seasonIndex) || row.seyr === seasonIndex
    ) : [],
  });
  const retainedHistory = plan && !plan.historical && Object.values(plan.coverage).some((season) => season.status === "partial")
    ? await prepareRetainedHistory({
      dynasty, plan, playerSeasonStats, playRows, statRowsByType, allAmericans, awardCandidates, identities: identityByUidCombined,
    })
    : [];

  const seasonComplete = games.some(hasCompletedNationalChampionship);
  if (plan) {
    const { changed, removed } = compareArchivedResults(plan.archivedGames, games);
    if (plan.historical || plan.legacy || plan.gaps.length || changed || removed || retainedHistory.length) {
      if (typeof options.confirmDynastyImport !== "function") {
        throw new Error("This refresh requires confirmation before it can update the archive.");
      }
      const confirmed = await options.confirmDynastyImport({
        year, week: progress.week, latest: plan.latest, gaps: plan.gaps,
        historical: plan.historical, legacy: plan.legacy, changed, removed, seasonComplete,
        retainedYears: retainedHistory.map((season) => season.year),
      });
      if (!confirmed) return { cancelled: true };
    }
  }

  const historyChanged = !plan || plan.historical || retainedHistory.length > 0;
  const loadedSaveStatus = progress?.dynastyPhase && !plan?.historical
    ? buildLoadedSaveStatus(progress, year, {
      coaches, teams: teamSeasons, games, postseasonEvents, isEligibleGame: hasSeasonGameResult,
    }) : null;
  const recordMarks = plan && !historyChanged && loadedSaveStatus
    ? await recordMarksForRefresh(dynasty, year, playerSeasonStats, { teams: teamSeasons, games }) : null;

  await db.transaction(
    "rw",
    db.teamSeasons,
    db.recruits,
    db.games,
    db.teams,
    db.teamStats,
    db.bowlGames,
    db.coaches,
    db.coachCareerBases,
    db.playerSeasonStats,
    db.playerAllAmericans2 ?? db.playerAllAmericans,
    db.playerAwards,
    db.playerIdentities,
    db.playerIdentitySeasonMap,
    db.dynasties,
    db.latestTeamSeasons,
    db.latestCoaches,
    db.latestPlayerSeasons,
    async () => {
      const d = await db.dynasties.get(dynastyId);
      if (!d || d.startYear !== dynasty.startYear || d.archiveRevision !== dynasty.archiveRevision ||
          d.lastDynastyImport?.id !== dynasty.lastDynastyImport?.id) {
        throw new Error("The archive changed during import. Click Refresh Dynasty again to review the save.");
      }

      // Replace the reviewed season. Retained history below is merged into previous snapshots.
      if (teamSeasons.length) {
        await db.teamSeasons.where("[dynastyId+seasonYear]").equals([dynastyId, year]).delete();
      }
      if (byType.MRCT && recruits.length) {
        await db.recruits.where("[dynastyId+seasonYear]").equals([dynastyId, year]).delete();
      }
      if (games.length) await db.games.where("[dynastyId+seasonYear]").equals([dynastyId, year]).delete();
      if (teamStats.length) await db.teamStats.where("[dynastyId+seasonYear]").equals([dynastyId, year]).delete();
      if (importedBowls.length) await db.bowlGames.where("[dynastyId+seasonYear]").equals([dynastyId, year]).delete();
      if (coaches.length) await db.coaches.where("[dynastyId+seasonYear]").equals([dynastyId, year]).delete();
      if (playerSeasonStats.length) {
        await db.playerSeasonStats.where("[dynastyId+seasonYear]").equals([dynastyId, year]).delete();
      }
      const aaTable = db.playerAllAmericans2 ?? db.playerAllAmericans;
      if (allAmericanRows.length) await aaTable.where("[dynastyId+seasonYear]").equals([dynastyId, year]).delete();
      if (awardRows.length) await db.playerAwards.where("[dynastyId+seasonYear]").equals([dynastyId, year]).delete();
      if (seasonIdentityMapRows.length) {
        await db.playerIdentitySeasonMap.where("[dynastyId+seasonYear]").equals([dynastyId, year]).delete();
      }

      const existingTeams = plan?.historical
        ? await db.teams.bulkGet(teams.map((team) => [dynastyId, team.tgid]))
        : null;
      await db.teams.bulkPut(existingTeams ? teams.filter((_, index) => !existingTeams[index]) : teams);
      if (recruits.length) await db.recruits.bulkPut(recruits);
      await db.teamSeasons.bulkPut(teamSeasons);
      await db.games.bulkPut(games);
      await db.teamStats.bulkPut(teamStats);
      await db.bowlGames.bulkPut(importedBowls);
      await db.coaches.bulkPut(coaches);
      await db.playerSeasonStats.bulkPut(playerSeasonStats);
      if (allAmericanRows.length) await aaTable.bulkPut(allAmericanRows);
      if (awardRows.length) await db.playerAwards.bulkPut(awardRows);
      if (identityUpdates.length && !plan?.historical) await db.playerIdentities.bulkPut(identityUpdates);
      if (newIdentities.length) await db.playerIdentities.bulkPut(newIdentities);
      if (seasonIdentityMapRows.length) await db.playerIdentitySeasonMap.bulkPut(seasonIdentityMapRows);
      for (const { recoveredStats, recoveredAllAmericans, recoveredAwards } of retainedHistory) {
        if (recoveredStats.length) await db.playerSeasonStats.bulkPut(recoveredStats);
        if (recoveredAllAmericans.length) await aaTable.bulkPut(recoveredAllAmericans);
        if (recoveredAwards.length) await db.playerAwards.bulkPut(recoveredAwards);
      }

      const archiveRevision = crypto.randomUUID();
      const dynastyPatch = { archiveRevision };
      if (historyChanged) {
        dynastyPatch.recordHistoryRevision = archiveRevision;
        if (d.playerRecordWatch) dynastyPatch.playerRecordWatch = { editions: d.playerRecordWatch.editions, marks: {} };
      } else if (recordMarks) {
        dynastyPatch.playerRecordWatch = watchPlayerRecords(d.playerRecordWatch, recordMarks, {
          seasonYear: year, week: progress.week, final: seasonComplete, teamIds: loadedSaveStatus.userTeamIds, benchmarks: fbsSeedsByKey,
          schoolAfterYear: schoolRecordBaselineYear(d),
        });
      }
      if (!plan?.historical) {
        const previous = d.inSeasonRecruitCommitments?.[year];
        const commitments = archiveInSeasonCommitments(previous, progress, recruits, new Set(teamSeasons.map((row) => row.tgid)));
        if (commitments !== previous) {
          dynastyPatch.inSeasonRecruitCommitments = { ...d.inSeasonRecruitCommitments, [year]: commitments };
        }
      }
      const magazineEditions = mergeMagazineEditions(d.magazineEditions, year, progress?.magazineCovers);
      if (magazineEditions !== d.magazineEditions) dynastyPatch.magazineEditions = magazineEditions;
      const injuryEditions = mergeInjuryEditions(d.injuryEditions, year, progress, d.injurySnapshot,
        { preserve: Boolean(plan?.historical) });
      if (injuryEditions !== d.injuryEditions) dynastyPatch.injuryEditions = injuryEditions;
      const dynastyPolls = mergePollSnapshot(d.dynastyPolls, year, progress, { preserve: Boolean(plan?.historical) });
      if (dynastyPolls !== d.dynastyPolls) dynastyPatch.dynastyPolls = dynastyPolls;
      if (loadedSaveStatus) {
        if (Array.isArray(progress.notableInjuries)) {
          dynastyPatch.injurySnapshot = nextInjurySnapshot(d.injurySnapshot, year, progress);
        }
        dynastyPatch.dynastyPhase = { ...progress.dynastyPhase, importedAt: new Date().toISOString() };
        dynastyPatch.loadedSaveStatus = loadedSaveStatus;
      }
      if (plan) {
        if (plan.historical && !seasonComplete) {
          plan.coverage[year] = { status: "partial", week: progress.week };
        } else {
          delete plan.coverage[year];
        }
        dynastyPatch.seasonCoverage = plan.coverage;
        if (!plan.historical) {
          dynastyPatch.currentYear = year;
          dynastyPatch.lastDynastyImport = {
            id: archiveRevision,
            seasonYear: year,
            week: progress.week,
            seasonComplete,
            importedAt: new Date().toISOString(),
          };
        }
        await rebuildCoachCareerBases();
        await rebuildLatestSnapshotsForDynasty({ dynastyId });
      } else {
        if (d.seasonCoverage?.[year]) {
          dynastyPatch.seasonCoverage = { ...d.seasonCoverage };
          if (seasonComplete) delete dynastyPatch.seasonCoverage[year];
          else dynastyPatch.seasonCoverage[year] = { status: "partial", week: null };
        }
        if (year >= Number(d.currentYear)) {
          dynastyPatch.currentYear = year + 1;
          if (!Number.isFinite(Number(d.startYear)) && Number.isFinite(Number(picked?.inferredStartYear))) {
            dynastyPatch.startYear = Math.trunc(Number(picked.inferredStartYear));
          }
        }
      }
      await db.dynasties.update(dynastyId, dynastyPatch);
    }
  );

  async function rebuildCoachCareerBases() {
    const allCoachRows = await db.coaches.where({ dynastyId }).toArray();
    const baseRows = computeCoachCareerBases({ dynastyId, coachRows: allCoachRows });
    await db.transaction("rw", db.coachCareerBases, async () => {
      await db.coachCareerBases.where({ dynastyId }).delete();
      if (baseRows.length) await db.coachCareerBases.bulkPut(baseRows);
    });
  }

  if (runMaintenance) {
    try {
      await db.transaction("rw", db.playerIdentitySeasonMap, db.playerIdentities, async () => {
        const identityMapRows = await db.playerIdentitySeasonMap.where({ dynastyId }).toArray();
        const usedUids = new Set(identityMapRows.map((r) => String(r.playerUid ?? "")).filter(Boolean));
        const identityRows = await db.playerIdentities.where({ dynastyId }).toArray();
        const orphanUids = identityRows
          .map((r) => String(r.playerUid ?? ""))
          .filter((uid) => uid && !usedUids.has(uid));
        if (!orphanUids.length) return;
        await db.playerIdentities
          .where("[dynastyId+playerUid]")
          .anyOf(orphanUids.map((uid) => [dynastyId, uid]))
          .delete();
      });
    } catch {
      // Pruning is optional; don't block imports.
    }

    if (!progress) {
      try {
        await rebuildCoachCareerBases();
        await rebuildLatestSnapshotsForDynasty({ dynastyId });
      } catch {
        // Legacy CSV imports can rebuild derived records later.
      }
    }

    try {
      await ensureCoachQuotesForSeason({ dynastyId, coachIds: coaches.map((c) => c.ccid) });
    } catch {
      // Coach quotes are optional.
    }

    if (!plan?.historical) {
      try {
        await upsertTeamLogosFromSeasonTeams({ dynastyId, seasonYear: year });
      } catch {
        // Team logos are optional.
      }
    }
  }

  const uncalibratedPlayerUids = [...new Set(playerSeasonStats
    .filter((row) => Number(row.classYear) === 0
      && !identityByUidCombined.get(String(row.playerUid))?.recruitingCaliberSource)
    .map((row) => row.playerUid))];
  if (uncalibratedPlayerUids.length || byType.MRCT) {
    await reconcilePlayerRecruitingCaliber({
      dynastyId,
      playerUids: uncalibratedPlayerUids,
      newPlayerUids: newIdentities.map((identity) => identity.playerUid),
      currentPlayerRows: playerSeasonStats,
      ...(byType.MRCT ? { classYear: year + 1 } : {}),
    });
  }

  return { dynastyId, seasonYear: year, teams: teamSeasons.length, games: games.length };
}
