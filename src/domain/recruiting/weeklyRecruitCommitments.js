import { recruitStars } from "./recruiting.js";
import { rankFreshmanRecruitingClass } from "./recruitingProspectRanks.js";

const CARD_LIMIT = 6;

function rankCommitments(recruits, resolveTeam, offseason = false) {
  return rankFreshmanRecruitingClass(recruits.map((row) => ({
    ...row,
    stars: offseason ? row.stars : (row.stars ?? recruitStars(row.overall)),
    positionRank: offseason && Number.isInteger(row.positionRank) && row.positionRank >= 0
      ? row.positionRank + 1 : null,
  }))).flatMap((row) => {
    const teamId = resolveTeam(row);
    return teamId == null ? [] : [{
      prid: row.prid, name: row.name, position: row.position, athlete: !!row.athlete,
      overallRating: row.overallRating, stars: row.stars, nationalRank: row.nationalRank, teamId,
      hometownId: row.hometownId, stateId: row.stateId,
    }];
  });
}

// The MRCT board contains a commitment bit but no week. Never attribute a
// change across a gap or a regenerated board to a particular week.
export function archiveInSeasonCommitments(previous, progress, recruits, eligibleTeams) {
  const week = progress?.week;
  if (!Number.isInteger(week) || week < 0 || !Number.isInteger(progress.regularSeasonWeeks) || week > progress.regularSeasonWeeks ||
      !["preseason", "season"].includes(progress?.dynastyPhase?.name) || !recruits.length ||
      (previous && week < previous.week)) return previous;

  let signature = 2166136261;
  const identity = [...recruits].sort((a, b) => a.prid - b.prid).map((row) =>
    JSON.stringify([row.prid, row.firstName, row.lastName, row.hometownId, row.stateId])).join("|");
  for (let i = 0; i < identity.length; i++) signature = Math.imul(signature ^ identity.charCodeAt(i), 16777619) >>> 0;

  const signed = recruits.filter((row) => row.committed).map((row) => row.prid);
  const weeks = { ...previous?.weeks };
  const sameBoard = previous?.signature === signature;
  if (sameBoard && (previous.week === week - 1 || (previous.week === week && Object.hasOwn(weeks, week)))) {
    const already = new Set(previous.signed);
    const stillListed = new Set((weeks[week] ?? []).map((row) => row.prid));
    const newCommitments = new Map(recruits.flatMap((row) => {
      const team = row.interestedTeams?.[0]?.tgid;
      return row.committed && eligibleTeams.has(team) && (!already.has(row.prid) || stillListed.has(row.prid))
        ? [[row.prid, team]] : [];
    }));
    weeks[week] = newCommitments.size ? rankCommitments(recruits, (row) => newCommitments.get(row.prid))
      .slice(0, CARD_LIMIT) : [];
  } else if (!signed.length) {
    // A full board with no commitments establishes that this week is empty.
    weeks[week] = [];
  }
  return { week, signature, signed, weeks };
}

// RCWK rows can also describe losing teams' offers. They count only
// when marked committed and confirmed by the recruit's final RCPR team.
export function offseasonCommitmentWeeks(prospects, weekRows, openWeek, eligibleTeams) {
  const weeks = Object.fromEntries(Array.from({ length: Math.max(0, openWeek - 1) },
    (_, index) => [index + 1, []]));
  const winningWeek = new Map();
  const prospectsById = new Map(prospects.map((row) => [row.prid, row]));
  for (const { prid, week, committed, teamId } of weekRows) {
    if (!committed || !Object.hasOwn(weeks, week) || !eligibleTeams.has(teamId)) continue;
    const recruit = prospectsById.get(prid);
    if (!recruit || recruit.transfer || recruit.inSeason || recruit.committedTeamId !== teamId) continue;
    winningWeek.set(prid, Math.min(week, winningWeek.get(prid) ?? week));
  }
  if (!winningWeek.size) return weeks;
  for (const row of rankCommitments(prospects, (recruit) => winningWeek.has(recruit.prid) ? recruit.committedTeamId : null, true)) {
    const entries = weeks[winningWeek.get(row.prid)];
    if (entries.length < CARD_LIMIT) entries.push(row);
  }
  return weeks;
}
