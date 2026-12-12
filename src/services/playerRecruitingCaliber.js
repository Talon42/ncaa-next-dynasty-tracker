import { db } from "../database/db.js";
import { calcTeamIdFromPgid } from "../domain/players/playerRosterIds.js";
import {
  buildRecruitingCaliberCandidates,
  estimatedRecruitingCaliber,
  estimatedRecruitingCaliberFromDecodedOverall,
  indexRecruitingCaliberCandidates,
  matchFreshmanRecruitingCaliber,
  mergeRecruitingCaliber,
  recruitingCaliberFromMatch,
} from "../domain/players/recruitingCaliber.js";

const UID_BATCH_SIZE = 400;
const EMPTY_CANDIDATE_INDEX = new Map();
const CALIBER_FIELDS = [
  "recruitingCaliberStars", "recruitingCaliberSource", "recruitingClassYear",
  "recruitingSourceSeasonYear", "recruitingSourcePrid", "recruitingCaliberPositionMatched",
  "recruitingNationalRank", "recruitingPositionRank", "recruitingOriginalPosition",
];

function hasIntegerOverall(value) {
  return value != null && String(value).trim() !== "" && Number.isInteger(Number(value));
}

function needsRecruitingRankMetadata(identity) {
  return identity.recruitingSourcePrid != null
    && (!Number.isInteger(identity.recruitingNationalRank)
      || !Number.isInteger(identity.recruitingPositionRank)
      || identity.recruitingOriginalPosition == null);
}

async function loadPlayerSeasonHistory(dynastyId, playerUids) {
  const rows = [];
  for (let start = 0; start < playerUids.length; start += UID_BATCH_SIZE) {
    const keys = playerUids.slice(start, start + UID_BATCH_SIZE).map((uid) => [dynastyId, uid]);
    rows.push(...await db.playerSeasonStats.where("[dynastyId+playerUid]").anyOf(keys).toArray());
  }
  return rows;
}

export async function resolveProfileRecruitingCaliber(dynastyId, identity, seasonRows) {
  if (!identity || !seasonRows.length
    || (identity.recruitingCaliberSource === "rcpt" && !needsRecruitingRankMetadata(identity))) return null;

  const result = await reconcileCaliber({
    dynastyId,
    playerUids: [identity.playerUid],
  }, { identity, seasonRows });
  return result.profileIdentity
    ? Object.fromEntries(CALIBER_FIELDS.filter((field) => Object.hasOwn(result.profileIdentity, field))
      .map((field) => [field, result.profileIdentity[field]]))
    : null;
}

export function reconcilePlayerRecruitingCaliber(options) {
  return reconcileCaliber(options);
}

async function reconcileCaliber({
  dynastyId, playerUids, classYear, newPlayerUids = [], currentPlayerRows = [],
} = {}, profileSnapshot) {
  if (!dynastyId) return { scanned: 0, matched: 0, unmatched: 0, ambiguous: 0, updated: 0 };

  const requestedUids = new Set(playerUids
    ? playerUids.map((uid) => String(uid ?? "").trim()).filter(Boolean) : []);
  const cohortUids = new Set();
  if (Number.isInteger(Number(classYear))) {
    const classYearNumber = Number(classYear);
    const cohortRows = await Promise.all([0, 1, 2, 3].map((yearLevel) =>
      db.playerSeasonStats.where("[dynastyId+seasonYear]")
        .equals([dynastyId, classYearNumber + yearLevel]).toArray()));
    for (const uid of cohortRows.flat()
      .filter((row) => row.classYear != null && Number(row.seasonYear) - Number(row.classYear) === classYearNumber)
      .map((row) => String(row.playerUid ?? "").trim()).filter(Boolean)) cohortUids.add(uid);
  }
  const scopedUids = [...new Set([...requestedUids, ...cohortUids])];
  if (!scopedUids.length) return { scanned: 0, matched: 0, unmatched: 0, ambiguous: 0, updated: 0 };

  const identities = profileSnapshot ? [profileSnapshot.identity] : [];
  for (let start = 0; !profileSnapshot && start < scopedUids.length; start += UID_BATCH_SIZE) {
    const keys = scopedUids.slice(start, start + UID_BATCH_SIZE).map((uid) => [dynastyId, uid]);
    identities.push(...await db.playerIdentities.where("[dynastyId+playerUid]").anyOf(keys).toArray());
  }
  const workIdentities = identities.filter((identity) => {
    const uid = String(identity.playerUid);
    if (cohortUids.has(uid)) return identity.recruitingCaliberSource !== "rcpt" || needsRecruitingRankMetadata(identity);
    if (!requestedUids.has(uid)) return false;
    if (Number.isInteger(Number(classYear))) return !identity.recruitingCaliberSource || needsRecruitingRankMetadata(identity);
    return identity.recruitingCaliberSource !== "rcpt" || needsRecruitingRankMetadata(identity);
  });
  if (!workIdentities.length) return { scanned: 0, matched: 0, unmatched: 0, ambiguous: 0, updated: 0 };
  const identityByUid = new Map(workIdentities.map((identity) => [String(identity.playerUid), identity]));
  const newUidSet = new Set(newPlayerUids.map((uid) => String(uid ?? "").trim()).filter(Boolean));
  const historyUids = [...identityByUid.keys()].filter((uid) => !newUidSet.has(uid));
  const existingStats = profileSnapshot?.seasonRows ?? await loadPlayerSeasonHistory(dynastyId, historyUids);
  const statsByUid = new Map();
  for (const row of [...existingStats, ...currentPlayerRows.filter((row) =>
    newUidSet.has(String(row.playerUid ?? "").trim()))]) {
    const uid = String(row.playerUid ?? "");
    if (!uid) continue;
    const rows = statsByUid.get(uid) ?? [];
    rows.push(row);
    statsByUid.set(uid, rows);
  }

  const sourceYears = new Set();
  const earliestByUid = new Map();
  for (const [uid, rows] of statsByUid) {
    rows.sort((a, b) => Number(a.seasonYear) - Number(b.seasonYear));
    const first = rows[0];
    const recruitingClassYear = Number(first?.seasonYear) - Number(first?.classYear);
    if (!first || !Number.isInteger(recruitingClassYear)) continue;
    earliestByUid.set(uid, { row: first, recruitingClassYear });
    sourceYears.add(recruitingClassYear - 1);
  }

  const recruitRows = await Promise.all([...sourceYears].map(async (seasonYear) => {
    const [inSeasonRows, offseasonRows] = await Promise.all([
      db.recruits.where("[dynastyId+seasonYear]").equals([dynastyId, seasonYear]).toArray(),
      db.offseasonRecruits.where("[dynastyId+seasonYear]").equals([dynastyId, seasonYear]).toArray(),
    ]);
    return [seasonYear, indexRecruitingCaliberCandidates(
      buildRecruitingCaliberCandidates(inSeasonRows, offseasonRows),
    )];
  }));
  const candidatesBySourceYear = new Map(recruitRows);

  const updates = [];
  let matched = 0;
  let unmatched = 0;
  let ambiguous = 0;
  for (const [uid, { row, recruitingClassYear }] of earliestByUid) {
    const identity = identityByUid.get(uid);
    if (!identity) continue;
    const candidates = candidatesBySourceYear.get(recruitingClassYear - 1) ?? EMPTY_CANDIDATE_INDEX;
    const result = matchFreshmanRecruitingCaliber({
      firstName: identity.firstName,
      lastName: identity.lastName,
      hometownId: identity.hometown,
      tgid: row.tgid ?? calcTeamIdFromPgid(row.pgid),
      position: row.position,
      classYear: recruitingClassYear,
    }, candidates);
    if (result.status === "matched") matched += 1;
    else if (result.status === "ambiguous") ambiguous += 1;
    else unmatched += 1;
    const earliestRatedSeason = (statsByUid.get(uid) ?? []).find((season) =>
      hasIntegerOverall(season.overall) || hasIntegerOverall(season.povr));
    const estimate = hasIntegerOverall(earliestRatedSeason?.overall)
      ? estimatedRecruitingCaliber(Number(earliestRatedSeason.overall), recruitingClassYear, earliestRatedSeason.seasonYear)
      : estimatedRecruitingCaliberFromDecodedOverall(earliestRatedSeason?.povr,
        recruitingClassYear, earliestRatedSeason?.seasonYear);
    const incoming = recruitingCaliberFromMatch(result)
      ?? estimate;
    const next = mergeRecruitingCaliber(identity, incoming);
    if (next !== identity) updates.push(next);
  }

  let profileIdentity;
  if (updates.length) {
    const expectedRevision = (await db.dynasties.get(dynastyId))?.archiveRevision;
    await db.transaction("rw", db.playerIdentities, db.dynasties, async () => {
      const currentDynasty = await db.dynasties.get(dynastyId);
      if (!currentDynasty || currentDynasty.archiveRevision !== expectedRevision) return;
      const currentIdentities = await db.playerIdentities.bulkGet(
        updates.map((identity) => [dynastyId, identity.playerUid]),
      );
      const safeUpdates = updates.flatMap((identity, index) => {
        const current = currentIdentities[index];
        if (!current) return [];
        const incoming = Object.fromEntries(CALIBER_FIELDS.map((field) => [field, identity[field]]));
        const merged = mergeRecruitingCaliber(current, incoming);
        return merged !== current ? [merged] : [];
      });
      if (safeUpdates.length) {
        await db.playerIdentities.bulkPut(safeUpdates);
        await db.dynasties.update(dynastyId, { archiveRevision: crypto.randomUUID() });
      }
      if (profileSnapshot) profileIdentity = safeUpdates[0] ?? currentIdentities[0];
    });
  }

  return { scanned: earliestByUid.size, matched, unmatched, ambiguous, updated: updates.length, ...(profileIdentity ? { profileIdentity } : {}) };
}
