import { compareRows, forSeason, integer, rosterPlayer, rosterTeam, senior } from "./source.mjs";

const statColumns = {
  PSOF: { passComp: "sacm", passAtt: "saat", passYds: "saya", passTd: "satd", passInt: "sain",
    rushAtt: "suat", rushYds: "suya", rushTd: "sutd", recvCat: "scca", recvYds: "scya", recvTd: "sctd" },
  PSDE: { defTkl: "sdta", defTfl: "sdtl", defSack: "slsk", defInt: "ssin", defPDef: "sdpd", defFF: "slff", defFR: "slfr" },
  PSKI: { fgm: "skfm", fga: "skfa", xpm: "skem", xpa: "skea", puntAtt: "spat", puntYds: "spya" },
  PSKP: { krAtt: "srka", krYds: "srky", prAtt: "srpa", prYds: "srpy" },
  PSOL: { olPancakes: "SOPA", olSacksAllowed: "SOSA" },
};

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
    jersey: integer(r.PJEN), position: integer(r.PPOS), classYear: integer(r.PYER),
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
}

export function validateRollover(context) {
  const { scope, report, state, before } = context;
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
