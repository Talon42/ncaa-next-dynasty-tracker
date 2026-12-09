import { compareRows, forSeason, integer, rosterPlayer, rosterTeam, senior } from "./source.mjs";
import { ONE_DECIMAL_KEYS, STAT_DEFS } from "../../src/domain/players/playerStatsUtils.js";
import { computePlayerCareerTotals } from "../../src/features/players/playerCareerStats.js";

export const statColumns = {
  PSOF: { passComp: "sacm", passAtt: "saat", passYds: "saya", passTd: "satd", passInt: "sain",
    rushAtt: "suat", rushYds: "suya", rushTd: "sutd", recvCat: "scca", recvYds: "scya", recvTd: "sctd" },
  PSDE: { defTkl: "sdta", defTfl: "sdtl", defSack: "slsk", defInt: "ssin", defPDef: "sdpd", defFF: "slff", defFR: "slfr" },
  PSKI: { fgm: "skfm", fga: "skfa", xpm: "skem", xpa: "skea", puntAtt: "spat", puntYds: "spya" },
  PSKP: { krAtt: "srka", krYds: "srky", prAtt: "srpa", prYds: "srpy" },
  PSOL: { olPancakes: "SOPA", olSacksAllowed: "SOSA" },
};

export function activeRosterRows(rows) {
  const byPgid = new Map();
  for (const row of rows.filter(rosterPlayer)) {
    const pgid = String(row.PGID);
    const bucket = byPgid.get(pgid) ?? [];
    bucket.push(row);
    byPgid.set(pgid, bucket);
  }
  return [...byPgid.values()].flatMap((bucket) =>
    bucket.length === 1 ? bucket : bucket.filter((row) => row.PTYP !== "3"));
}

export function matchRosterLifecycle(priorRows, currentRows) {
  const progressionCompatible = (prior, next) => next.classYear >= prior.classYear &&
    next.classYear <= prior.classYear + 1;
  const stableKey = (row) => [row.first, row.last, row.home, row.position].join("|");
  const nameKey = (row) => [row.first, row.last].join("|");
  const currentByStableKey = new Map();
  const currentByName = new Map();
  for (const next of currentRows) {
    const stableBucket = currentByStableKey.get(stableKey(next)) ?? [];
    stableBucket.push(next);
    currentByStableKey.set(stableKey(next), stableBucket);
    const nameBucket = currentByName.get(nameKey(next)) ?? [];
    nameBucket.push(next);
    currentByName.set(nameKey(next), nameBucket);
  }
  const candidates = priorRows.map((prior) =>
    (currentByStableKey.get(stableKey(prior)) ?? []).filter((next) => progressionCompatible(prior, next)));
  const reverseCounts = new Map();
  for (const matches of candidates) for (const next of matches) reverseCounts.set(next, (reverseCounts.get(next) ?? 0) + 1);
  const pairs = [];
  const matchedPrior = new Set();
  const matchedCurrent = new Set();
  let ambiguous = 0;
  for (const [index, matches] of candidates.entries()) {
    if (matches.length === 1 && reverseCounts.get(matches[0]) === 1) {
      pairs.push([priorRows[index], matches[0]]);
      matchedPrior.add(priorRows[index]);
      matchedCurrent.add(matches[0]);
    } else if (matches.length || (currentByName.get(nameKey(priorRows[index])) ?? []).length) {
      ambiguous++;
    }
  }
  return { pairs, matchedPrior, matchedCurrent, ambiguous };
}

export function validatePlayers(context) {
  const { source, report, scope, state, decoded } = context;
  const players = forSeason(context, "playerSeasonStats");
  const sourceByPgid = Map.groupBy(source.PLAY.filter(rosterPlayer), (row) => row.PGID);
  const expected = [...sourceByPgid.values()].flatMap((rows) =>
    rows.length === 1 ? rows : rows.filter((row) => row.PTYP !== "3"));
  const identities = new Map(state.playerIdentities.filter((r) => r.dynastyId === scope.dynastyId)
    .map((r) => [r.playerUid, r]));
  const ratings = new Map(source.PRLU.map((r) => [String(r.LUVL ?? r.luvl), integer(r.LURT ?? r.lurt)]));
  const roster = expected.map((r) => ({
    pgid: r.PGID, tgid: rosterTeam(r.PGID) > 0 ? String(rosterTeam(r.PGID)) : null,
    jersey: integer(r.PJEN), position: integer(r.PPOS), classYear: integer(r.PYER), overall: integer(r.POVR),
    redshirt: integer(r.PRSD), prideStickers: integer(r.PRST),
    povr: ratings.get(r.POVR) ?? null, pspd: ratings.get(r.PSPD) ?? null, ptha: ratings.get(r.PTHA) ?? null,
    firstName: r.FirstName.trim(), lastName: r.LastName.trim(), hometown: r.RCHD.trim(),
  }));
  const fields = Object.keys(roster[0]);
  const display = players.filter((r) => r.position != null).map((r) => {
    const identity = identities.get(r.playerUid);
    return { ...r, firstName: identity?.firstName, lastName: identity?.lastName, hometown: identity?.hometown };
  });
  compareRows(context, "PLY-01", "active roster", display, roster, (row) => row.pgid,
    (row) => Object.fromEntries(fields.map((k) => [k, row[k]])));
  const statsIds = new Set(expected.map((r) => r.PGID));
  const stats = new Map();
  for (const [table, columns] of Object.entries(statColumns)) {
    for (const row of source[table] ?? []) {
      if (integer(row.SEYR) !== decoded.progress.seasonIndex || !rosterPlayer(row)) continue;
      statsIds.add(row.PGID);
      const total = stats.get(row.PGID) ?? {};
      for (const [field, column] of Object.entries(columns)) {
        const name = Object.keys(row).find((key) => key.toLowerCase() === column.toLowerCase());
        const value = integer(row[name]);
        if (value != null) total[field] = (total[field] ?? 0) + value;
      }
      stats.set(row.PGID, total);
    }
  }
  const statFields = Object.values(statColumns).flatMap(Object.keys);
  compareRows(context, "PSTAT-01", "playerSeasonStats", players,
    [...statsIds].map((pgid) => ({ pgid, ...stats.get(pgid) })), (r) => r.pgid,
    (r) => [r.pgid, ...statFields.map((k) => r[k] ?? null)]);
  const maps = forSeason(context, "playerIdentitySeasonMap");
  const index = new Map(maps.map((r) => [r.pgid, r.playerUid]));
  report.equal("PLY-02", { ...scope, table: "playerIdentitySeasonMap", field: "unique player UIDs" },
    new Set(players.map((r) => r.playerUid)).size, players.length);
  report.equal("PLY-02", { ...scope, table: "playerIdentitySeasonMap", field: "membership" },
    index.size, players.length);
  for (const player of players) {
    report.equal("PLY-02", { ...scope, table: "playerIdentitySeasonMap", entity: player.pgid },
      index.get(player.pgid), player.playerUid);
    report.check("PLY-02", { ...scope, table: "playerIdentities", entity: player.pgid },
      identities.has(player.playerUid), { expected: "existing identity", actual: player.playerUid });
  }
  validateCareerTotals(context);
}

export function validateCareerTotals(context) {
  const { report, scope, state } = context;
  const rowsByUid = Map.groupBy(state.playerSeasonStats.filter((row) =>
    row.dynastyId === scope.dynastyId && row.playerUid), (row) => row.playerUid);
  const keys = [...new Set(STAT_DEFS.map(({ key }) => key))];
  const longest = new Set(["fgLong", "puntLong", "krLong", "prLong"]);
  for (const [playerUid, rows] of rowsByUid) {
    const expected = { gpOff: 0, gpDef: 0, gpSpec: 0, gpOl: 0,
      fgLong: null, puntLong: null, krLong: null, prLong: null };
    for (const key of keys) if (!ONE_DECIMAL_KEYS.has(key) && !longest.has(key)) expected[key] = 0;
    for (const row of rows) {
      for (const key of ["gpOff", "gpDef", "gpSpec", "gpOl"]) {
        const value = Number(row[key]);
        if (Number.isFinite(value)) expected[key] += value;
      }
      for (const key of keys) {
        if (ONE_DECIMAL_KEYS.has(key)) continue;
        const value = Number(row[key]);
        if (longest.has(key)) {
          if (Number.isFinite(value)) expected[key] = expected[key] == null ? value : Math.max(expected[key], value);
        } else if (Number.isFinite(value)) expected[key] = (expected[key] ?? 0) + value;
      }
    }
    report.equal("PSTAT-04", { ...scope, table: "playerSeasonStats", entity: playerUid, field: "career totals" },
      computePlayerCareerTotals(rows), expected);
  }
}

export function validateRollover(context) {
  const { scope, report, state, before, source, beforeSource } = context;
  const current = new Map(forSeason(context, "playerSeasonStats").map((r) => [r.pgid, r]));
  const previous = new Map(before.playerSeasonStats
    .filter((r) => r.dynastyId === scope.dynastyId && r.seasonYear === scope.year - 1)
    .map((r) => [r.pgid, r]));
  const identity = new Map(state.playerIdentities.filter((r) => r.dynastyId === scope.dynastyId)
    .map((r) => [r.playerUid, [r.firstName, r.lastName, r.hometown]]));
  const key = { ...scope, table: "playerSeasonStats" };
  // Curated real transition cases corroborated by source name, hometown, position and class.
  for (const [pgid, oldBio, nextBio] of [
    ["85", ["Liam", "Szarka", "1319"], ["Liam", "Szarka", "1319"]],
    ["17269", ["Dylan", "Morales", "5467"], ["Jayce", "Ware", "1213"]],
  ]) {
    report.equal("PLY-02", { ...key, entity: pgid, field: "prior biographical reference" },
      identity.get(previous.get(pgid)?.playerUid), oldBio);
    report.equal("PLY-02", { ...key, entity: pgid, field: "current biographical reference" },
      identity.get(current.get(pgid)?.playerUid), nextBio);
    report.equal(pgid === "85" ? "PLY-02" : "PLY-05", { ...key, entity: pgid, field: "UID continuity" },
      current.get(pgid)?.playerUid === previous.get(pgid)?.playerUid, pgid === "85");
  }
  const departed = previous.get("92");
  report.equal("PLY-03", { ...key, entity: "92", field: "prior biographical reference" },
    identity.get(departed?.playerUid), ["Alex", "Thompson", "10068"]);
  const active = new Set([...current.values()].map((row) => row.playerUid));
  report.equal("PLY-03", { ...key, entity: "92", field: "departed identity still active" },
    active.has(departed?.playerUid), false);
  const incoming = current.get("17269");
  const priorUids = new Set([...previous.values()].map((r) => r.playerUid));
  report.equal("PLY-04", { ...key, entity: "17269", field: "incoming identity has prior stats" },
    priorUids.has(incoming?.playerUid), false);

  if (context.lifecycleBaseline?.source?.PLAY && source?.PLAY) {
    validateRosterLifecycle(context, previous, current);
  }
}

function validateRosterLifecycle(context, previous, current) {
  const { scope, report, state, source, lifecycleBaseline } = context;
  const normalize = (value) => String(value ?? "").trim().toLowerCase();
  const bio = (row) => ({
    first: normalize(row.FirstName), last: normalize(row.LastName), home: normalize(row.RCHD),
    position: normalize(row.PPOS), classYear: integer(row.PYER),
    team: String(rosterTeam(row.PGID)), pgid: String(row.PGID),
  });
  const priorRows = activeRosterRows(lifecycleBaseline.source.PLAY).map(bio);
  const currentRows = activeRosterRows(source.PLAY).map(bio);
  const priorState = lifecycleBaseline.state;
  const priorMap = new Map(priorState.playerIdentitySeasonMap
    .filter((row) => row.dynastyId === scope.dynastyId && row.seasonYear === scope.year - 1)
    .map((row) => [String(row.pgid), row.playerUid]));
  const currentMap = new Map(state.playerIdentitySeasonMap
    .filter((row) => row.dynastyId === scope.dynastyId && row.seasonYear === scope.year)
    .map((row) => [String(row.pgid), row.playerUid]));
  const identities = new Set(state.playerIdentities.filter((row) => row.dynastyId === scope.dynastyId)
    .map((row) => row.playerUid));
  const nameKey = (row) => [row.first, row.last].join("|");
  const { pairs, matchedPrior, matchedCurrent, ambiguous } =
    matchRosterLifecycle(priorRows, currentRows);

  let transfers = 0;
  let unverifiedBaseline = 0;
  for (const [prior, next] of pairs) {
    const oldUid = priorMap.get(prior.pgid);
    const newUid = currentMap.get(next.pgid);
    if (oldUid) {
      report.equal("PLY-06", { ...scope, table: "playerIdentitySeasonMap", entity: `${prior.pgid}->${next.pgid}`,
        field: "source-backed returning identity" }, newUid, oldUid);
    } else {
      unverifiedBaseline++;
    }
    if (prior.team !== next.team) transfers++;
  }
  let departed = 0;
  const historical = new Map(priorState.playerSeasonStats.filter((row) => row.dynastyId === scope.dynastyId)
    .map((row) => [row.playerUid, row]));
  for (const prior of priorRows) {
    if (matchedPrior.has(prior)) continue;
    const hasNameCandidate = currentRows.some((next) => prior.first === next.first && prior.last === next.last);
    if (hasNameCandidate) continue;
    departed++;
    const uid = priorMap.get(prior.pgid);
    report.check("PLY-06", { ...scope, table: "playerIdentities", entity: prior.pgid, field: "departed history retained" },
      Boolean(uid && identities.has(uid) && historical.has(uid)), { expected: "identity and prior player history retained", actual: uid });
  }
  let incomingCount = 0;
  const previousUids = new Set(priorMap.values());
  const priorByPgid = new Map(priorRows.map((row) => [row.pgid, row]));
  const priorByName = new Map();
  for (const prior of priorRows) {
    const nameBucket = priorByName.get(nameKey(prior)) ?? [];
    nameBucket.push(prior);
    priorByName.set(nameKey(prior), nameBucket);
  }
  for (const next of currentRows) {
    if (matchedCurrent.has(next)) continue;
    const sameNamePriors = priorByName.get(nameKey(next)) ?? [];
    if (sameNamePriors.length) continue;
    incomingCount++;
    const newUid = currentMap.get(next.pgid);
    report.check("PLY-06", { ...scope, table: "playerIdentitySeasonMap", entity: next.pgid,
      field: "incoming player distinct identity" }, Boolean(newUid && !previousUids.has(newUid)),
    { expected: "new identity with no unrelated prior history", actual: newUid });
    const recycled = priorByPgid.get(next.pgid);
    if (recycled) {
      const oldUid = priorMap.get(recycled.pgid);
      report.check("PLY-06", { ...scope, table: "playerIdentitySeasonMap", entity: next.pgid,
        field: "recycled PGID has distinct identity" }, Boolean(newUid && newUid !== oldUid),
      { expected: "distinct UID after source bio changed", actual: { oldUid, newUid } });
    }
  }
  report.note("PLY-LIFECYCLE", scope, {
    matchedReturning: pairs.length, departed, incoming: incomingCount, recycledPgid: currentRows.filter((row) =>
      priorByPgid.has(row.pgid) && !matchedCurrent.has(row)).length, transfers, ambiguous,
    unverifiedBaseline,
    identityEvidence: "05_seasoncomplete to rollover; unique name, hometown, position, and class progression; duplicate PTYP=3 PGIDs excluded",
  });
}

export function validateLatest(context) {
  const { state, scope } = context;
  for (const [history, latest, key, fields] of [
    ["playerSeasonStats", "latestPlayerSeasons", "playerUid", ["seasonYear", "tgid", "pgid", "position"]],
    ["coaches", "latestCoaches", "ccid", ["seasonYear", "tgid", "firstName", "lastName"]],
    ["teamSeasons", "latestTeamSeasons", "tgid", ["seasonYear", "tdna", "cgid", "tcrk"]],
  ]) {
    const groups = Map.groupBy(state[history].filter((r) => r.dynastyId === scope.dynastyId && !senior(r.tgid) && r[key]), (r) => r[key]);
    const expected = [...groups.values()].map((values) =>
      values.reduce((best, row) => row.seasonYear > best.seasonYear ? row : best));
    compareRows(context, "SNAP-01", latest, state[latest].filter((r) => r.dynastyId === scope.dynastyId), expected,
      (r) => r[key], (r) => fields.map((field) => r[field]));
  }
}
