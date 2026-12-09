import { recruitStars } from "../recruiting/recruiting.js";

const CALIBER_SOURCE_PRIORITY = { estimated: 1, calculated: 2, rcpt: 3 };

function normalizedName(value) {
  return String(value ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]/g, "");
}

function normalizedTeamId(value) {
  if (value == null || String(value).trim() === "") return null;
  const id = Number(value);
  return Number.isInteger(id) && id >= 0 && id < 511 ? String(id) : null;
}

function recruitKey(row) {
  return `${row.seasonYear}|${row.prid}`;
}

function committedInSeasonTeam(row) {
  if (!row.committed || !Array.isArray(row.interestedTeams)) return null;
  const commitments = row.interestedTeams.filter((team) => Number(team?.score) === 2100);
  return commitments.length === 1 ? normalizedTeamId(commitments[0]?.tgid) : null;
}

function validStars(value) {
  return Number.isInteger(value) && value >= 1 && value <= 5;
}

function identityMatchKey({ firstName, lastName, hometownId, tgid, classYear }) {
  return [classYear, normalizedName(firstName), normalizedName(lastName),
    String(hometownId ?? "").trim(), normalizedTeamId(tgid) ?? ""].join("|");
}

export function buildRecruitingCaliberCandidates(inSeasonRows = [], offseasonRows = []) {
  const candidates = new Map();

  for (const row of offseasonRows) {
    const prid = Number(row.prid);
    const seasonYear = Number(row.seasonYear);
    if (!Number.isInteger(prid) || prid < 0 || prid >= 21000 || row.transfer) continue;
    const existing = candidates.get(recruitKey({ seasonYear, prid })) ?? {};
    candidates.set(recruitKey({ seasonYear, prid }), {
      ...existing,
      seasonYear,
      classYear: seasonYear + 1,
      prid,
      firstName: row.firstName ?? existing.firstName ?? "",
      lastName: row.lastName ?? existing.lastName ?? "",
      hometownId: row.hometownId ?? existing.hometownId ?? null,
      position: row.position ?? existing.position ?? null,
      committedTeamId: normalizedTeamId(row.committedTeamId) ?? existing.committedTeamId ?? null,
      stars: validStars(row.stars) ? row.stars : existing.stars ?? null,
      source: validStars(row.stars) ? "rcpt" : existing.source ?? null,
    });
  }

  for (const row of inSeasonRows) {
    const prid = Number(row.prid);
    const seasonYear = Number(row.seasonYear);
    if (!Number.isInteger(prid) || prid < 0 || prid >= 21000) continue;
    const key = recruitKey({ seasonYear, prid });
    const existing = candidates.get(key) ?? {};
    const inSeasonTeamId = committedInSeasonTeam(row);
    const calculatedStars = row.committed ? recruitStars(row.overall) : null;
    const hasRcptStars = validStars(existing.stars) && existing.source === "rcpt";
    candidates.set(key, {
      ...existing,
      seasonYear,
      classYear: seasonYear + 1,
      prid,
      firstName: existing.firstName ?? row.firstName ?? "",
      lastName: existing.lastName ?? row.lastName ?? "",
      hometownId: existing.hometownId ?? row.hometownId ?? null,
      position: existing.position ?? row.position ?? null,
      committedTeamId: existing.committedTeamId ?? inSeasonTeamId,
      stars: hasRcptStars ? existing.stars : calculatedStars,
      source: hasRcptStars ? "rcpt" : validStars(calculatedStars) ? "calculated" : existing.source ?? null,
    });
  }

  return [...candidates.values()].filter((row) => row.committedTeamId && validStars(row.stars));
}

export function indexRecruitingCaliberCandidates(candidates = []) {
  const index = new Map();
  for (const candidate of candidates) {
    const key = identityMatchKey({
      firstName: candidate.firstName,
      lastName: candidate.lastName,
      hometownId: candidate.hometownId,
      tgid: candidate.committedTeamId,
      classYear: candidate.classYear,
    });
    index.set(key, [...(index.get(key) ?? []), candidate]);
  }
  return index;
}

export function matchFreshmanRecruitingCaliber(player, candidates = []) {
  const firstName = normalizedName(player?.firstName);
  const lastName = normalizedName(player?.lastName);
  const hometownId = String(player?.hometownId ?? "").trim();
  const teamId = normalizedTeamId(player?.tgid);
  const classYear = Number(player?.classYear);
  if (!firstName || !lastName || !hometownId || !teamId || !Number.isInteger(classYear)) {
    return { status: "unmatched", candidate: null };
  }

  const candidateIndex = candidates instanceof Map ? candidates : indexRecruitingCaliberCandidates(candidates);
  const matches = candidateIndex.get(identityMatchKey({ firstName, lastName, hometownId, tgid: teamId, classYear })) ?? [];
  if (matches.length !== 1) {
    return { status: matches.length ? "ambiguous" : "unmatched", candidate: null };
  }

  const candidate = matches[0];
  return {
    status: "matched",
    candidate,
    positionMatched: player.position != null && candidate.position != null
      && Number.isInteger(Number(player.position))
      && Number.isInteger(Number(candidate.position))
      && Number(player.position) === Number(candidate.position),
  };
}

export function estimatedRecruitingCaliber(rawOverall, classYear, sourceSeasonYear) {
  const stars = recruitStars(rawOverall);
  if (!validStars(stars)) return null;
  return {
    recruitingCaliberStars: stars,
    recruitingCaliberSource: "estimated",
    recruitingClassYear: Number.isInteger(Number(classYear)) ? Number(classYear) : null,
    recruitingSourceSeasonYear: Number.isInteger(Number(sourceSeasonYear)) ? Number(sourceSeasonYear) : null,
    recruitingSourcePrid: null,
    recruitingCaliberPositionMatched: null,
  };
}

export function recruitingCaliberFromMatch(match) {
  if (match?.status !== "matched" || !match.candidate) return null;
  const { candidate } = match;
  return {
    recruitingCaliberStars: candidate.stars,
    recruitingCaliberSource: candidate.source,
    recruitingClassYear: candidate.classYear,
    recruitingSourceSeasonYear: candidate.seasonYear,
    recruitingSourcePrid: candidate.prid,
    recruitingCaliberPositionMatched: match.positionMatched,
  };
}

export function mergeRecruitingCaliber(identity, incoming) {
  if (!incoming?.recruitingCaliberSource || !validStars(incoming.recruitingCaliberStars)) return identity;
  const existingSource = identity?.recruitingCaliberSource;
  const existingClass = Number(identity?.recruitingClassYear);
  const incomingClass = Number(incoming.recruitingClassYear);
  const existingPriority = CALIBER_SOURCE_PRIORITY[existingSource] ?? 0;
  const incomingPriority = CALIBER_SOURCE_PRIORITY[incoming.recruitingCaliberSource] ?? 0;
  if (existingSource === "rcpt" || existingPriority > incomingPriority) return identity;
  if (existingPriority === incomingPriority) {
    if (incomingPriority === 1 && incoming.recruitingSourceSeasonYear < identity.recruitingSourceSeasonYear) {
      return { ...identity, ...incoming };
    }
    return identity;
  }
  if (existingSource && existingClass !== incomingClass && incoming.recruitingCaliberSource !== "rcpt") return identity;
  return { ...identity, ...incoming };
}
