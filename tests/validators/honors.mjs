import { compareRows, forSeason, reference, rosterPlayer } from "./source.mjs";

export function validateHonors(context) {
  const { scope, source, report, decoded } = context;
  const players = new Map(forSeason(context, "playerSeasonStats").map((row) => [row.pgid, row.playerUid]));
  const identityByPgid = new Map(forSeason(context, "playerIdentitySeasonMap").map((row) => [row.pgid, row.playerUid]));
  const year = String(decoded.progress.seasonIndex);
  // Source AAPL and source roster rules define the expected award set. Do not use imported
  // player rows to decide whether an expected honor exists; that can mask paired omissions.
  const eligible = (row) => row.SEYR === year && rosterPlayer(row);
  const honors = decoded.progress.honorsAvailable;
  const allAmerican = honors ? source.AAPL.filter(eligible).map((r) => ({
    pgid: r.PGID, playerUid: identityByPgid.get(r.PGID) ?? null,
    cgid: r.CGID, ttyp: Number(r.TTYP), ppos: Number(r.PPOS),
  })) : [];
  compareRows(context, "AWD-02", "playerAllAmericans2", forSeason(context, "playerAllAmericans2"),
    allAmerican, (r) => [r.pgid, r.cgid, r.ttyp].join("/"),
    (r) => [r.pgid, r.playerUid, r.cgid, r.ttyp, r.ppos]);
  const awards = forSeason(context, "playerAwards");
  if (!honors) report.equal("AWD-01", { ...scope, table: "playerAwards" }, awards.length, 0);
  const winners = reference.winners[scope.fixture];
  if (winners) {
    const expected = winners.map((pgid, poat) => ({
      pgid: String(pgid), playerUid: players.get(String(pgid)), poat, poar: 0,
    }));
    compareRows(context, "AWD-01", "playerAwards", awards, expected, (r) => r.poat,
      (r) => [r.pgid, r.playerUid, r.poat, r.poar]);
  }
  for (const row of awards) {
    report.equal("AWD-03", { ...scope, table: "playerAwards", entity: row.awardKey },
      row.playerUid, players.get(row.pgid));
  }
}
