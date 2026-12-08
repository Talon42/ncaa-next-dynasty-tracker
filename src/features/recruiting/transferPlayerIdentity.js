import { db, getImportedSeasonYears } from "../../database/db";

function normalizedName(value) {
  return String(value ?? "").trim().toLocaleLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

function sameNumber(left, right, tolerance = 0) {
  const a = Number(left);
  const b = Number(right);
  return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tolerance;
}

// Transfer PRID is the corresponding TRAN.PGID. Historical maps may contain
// multiple players for a reused PGID, so use the source team to disambiguate.
export async function resolveTransferPlayerUid(dynastyId, recruit) {
  const pgid = String(recruit?.prid ?? "").trim();
  const seasonYear = Number(recruit?.seasonYear);
  if (!dynastyId || !pgid || !Number.isFinite(seasonYear)) return null;

  const [stringIdRows, numericIdRows, importedYears] = await Promise.all([
    db.playerIdentitySeasonMap.where("pgid").equals(pgid).toArray(),
    Number.isFinite(Number(pgid)) ? db.playerIdentitySeasonMap.where("pgid").equals(Number(pgid)).toArray() : [],
    getImportedSeasonYears(dynastyId),
  ]);
  const idRows = [...stringIdRows, ...numericIdRows].filter((row) =>
    row.dynastyId === dynastyId && Number(row.seasonYear) <= seasonYear && String(row.pgid) === pgid
  );
  const idUids = [...new Set(idRows.map((row) => String(row.playerUid ?? "").trim()).filter(Boolean))];

  const transferFrom = String(recruit.transferFrom ?? "").trim();
  const sourceRows = transferFrom
    ? (await Promise.all(importedYears.filter((year) => year <= seasonYear).map((year) =>
      db.playerSeasonStats.where("[dynastyId+seasonYear+tgid]")
        .equals([dynastyId, year, transferFrom])
        .toArray()
    ))).flat()
    : [];
  const sourceUids = new Set(sourceRows.map((row) => String(row.playerUid ?? "").trim()).filter(Boolean));

  if (idUids.length === 1 && (!sourceRows.length || sourceUids.has(idUids[0]))) return idUids[0];
  if (idUids.length > 1) {
    const sourceMatches = idUids.filter((uid) => sourceUids.has(uid));
    if (sourceMatches.length === 1) return sourceMatches[0];
  }

  if (!sourceRows.length) return null;
  const identities = await db.playerIdentities.where("dynastyId").equals(dynastyId).toArray();
  const identityByUid = new Map(identities.map((identity) => [String(identity.playerUid), identity]));
  const recruitName = normalizedName(`${recruit.firstName ?? ""}${recruit.lastName ?? ""}`);
  if (!recruitName) return null;

  const candidates = new Map();
  for (const row of sourceRows) {
    const uid = String(row.playerUid ?? "").trim();
    const identity = identityByUid.get(uid);
    if (!uid || !identity || normalizedName(`${identity.firstName ?? ""}${identity.lastName ?? ""}`) !== recruitName) continue;

    const samePosition = sameNumber(identity.position, recruit.position);
    const sameHometown = String(identity.hometown ?? "").trim() === String(recruit.hometownId ?? "").trim();
    const sameHeight = sameNumber(identity.height, recruit.height, 1);
    const sameWeight = sameNumber(identity.weight, recruit.weight, 5);
    const corroborationCount = [samePosition, sameHometown, sameHeight, sameWeight].filter(Boolean).length;
    if (!corroborationCount) continue;

    const score = (samePosition ? 4 : 0) + (sameHometown ? 3 : 0) + (sameHeight ? 2 : 0) + (sameWeight ? 2 : 0);
    const current = candidates.get(uid);
    if (!current || score > current.score) candidates.set(uid, { uid, score });
  }

  const ranked = [...candidates.values()].sort((a, b) => b.score - a.score || a.uid.localeCompare(b.uid));
  if (!ranked.length || (ranked[1] && ranked[0].score === ranked[1].score)) return null;
  return ranked[0].uid;
}
