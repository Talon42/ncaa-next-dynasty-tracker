import { archetypeLabelFromPposAndPten } from "../../domain/players/archetype";
import { formatHeight, formatWeight } from "../../domain/players/playerMeasurements";
import { positionLabel } from "../../domain/players/playerStatsUtils";
import {
  adjustedRecruitOverall,
  normalizeOffseasonRecruitInterests,
  recruitPositionGroup,
  recruitStageLabel,
  recruitStars,
} from "../../domain/recruiting/recruiting";
import { matchTeamAbbreviation } from "../../services/abbreviationService";
import { calculateFreshmanRecruitPositionMeans, preferOffseasonRecruitDisplay } from "../../domain/recruiting/recruitRatingMeans";

export function recruitSortValue(recruit, key) {
  return ({
    rank: recruit.rank,
    name: recruit.name,
    position: recruit.positionName,
    height: recruit.height,
    weight: recruit.weight,
    caliber: recruit.stars,
    tendency: recruit.tendency,
    hometown: recruit.city,
    state: recruit.state,
    interestedTeams: recruit.committed ? "" : recruit.schools.map((team) => team.abbreviation).join(", "),
    stage: recruit.stageName,
    commitment: recruit.commitment,
  })[key];
}

function decorateRecruit(recruit, stageName, { offseasonRecord = false, teamById, hometowns, eligibleTeamIds = new Set(teamById.keys()) }) {
  const interestedTeams = offseasonRecord
    ? normalizeOffseasonRecruitInterests(recruit.interestedTeams, eligibleTeamIds)
    : recruit.interestedTeams;
  const schools = interestedTeams.map(({ tgid, score }) => {
    const team = teamById.get(tgid);
    return {
      tgid,
      score,
      name: team?.name || `Team ${tgid}`,
      abbreviation: team?.abbreviation || tgid,
      cgid: team?.cgid ?? null,
      logoUrl: team?.logoUrl || "",
    };
  });
  const committedTeam = recruit.committedTeamId ? teamById.get(recruit.committedTeamId) : schools[0];
  const committedTeamName = committedTeam?.name || (recruit.committedTeamId ? `Team ${recruit.committedTeamId}` : null);
  return {
    ...recruit,
    name: [recruit.firstName, recruit.lastName].filter(Boolean).join(" ") || `Recruit #${recruit.prid}`,
    positionName: recruit.athlete ? "ATH" : recruit.position == null ? "" : positionLabel(recruit.position),
    tendency: recruit.pten == null ? null : archetypeLabelFromPposAndPten(recruit.position, recruit.pten),
    heightLabel: formatHeight(recruit.height),
    weightLabel: formatWeight(recruit.weight),
    city: hometowns.cityByIndex.get(recruit.hometownId),
    state: hometowns.stateById.get(recruit.stateId),
    stars: offseasonRecord ? recruit.stars ?? null : recruit.stars ?? recruitStars(recruit.overall),
    positionRank: offseasonRecord && Number.isInteger(recruit.positionRank) && recruit.positionRank >= 0
      ? recruit.positionRank + 1
      : null,
    stageName,
    commitment: recruit.committed ? `Committed${committedTeamName ? ` to ${committedTeamName}` : ""}` : "Uncommitted",
    committedTeamName: committedTeamName || "",
    committedTeamId: committedTeam?.tgid ?? recruit.committedTeamId ?? null,
    committedConferenceId: committedTeam?.cgid ?? null,
    committedTeamLogoUrl: committedTeam?.logoUrl || "",
    transferFromName: teamById.get(recruit.transferFrom)?.name,
    schools,
  };
}

function rankOffseasonProspects(prospects) {
  const derivedPositionRanks = new Map();
  const positionGroups = new Set(prospects.map((recruit) => recruitPositionGroup(recruit.position)).filter((group) => group >= 0));
  for (const group of positionGroups) {
    for (const transfer of [false, true]) {
      const players = prospects.filter((recruit) => recruitPositionGroup(recruit.position) === group && recruit.transfer === transfer)
        .sort((a, b) => adjustedRecruitOverall(b) - adjustedRecruitOverall(a)
          || a.name.localeCompare(b.name) || a.prid - b.prid);
      players.forEach((recruit, index) => {
        derivedPositionRanks.set(`${transfer}:${recruit.prid}`, recruit.positionRank ?? index + 1);
      });
    }
  }
  return prospects.map((recruit) => ({
    ...recruit,
    positionRank: derivedPositionRanks.get(`${recruit.transfer}:${recruit.prid}`) ?? recruit.positionRank,
  })).sort((a, b) => (b.stars ?? -1) - (a.stars ?? -1)
    || adjustedRecruitOverall(b) - adjustedRecruitOverall(a)
    || (a.positionRank ?? Number.MAX_SAFE_INTEGER) - (b.positionRank ?? Number.MAX_SAFE_INTEGER)
    || a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" })
    || a.prid - b.prid);
}

export function buildRecruitingBoards({
  recruits, offseasonRecruits, classRankings, teams, allTeamSeasons,
  teamLogoRows, overrideRows, hometowns, abbreviations, sourceSeason, offseason,
}) {
    const positionRatingMeans = calculateFreshmanRecruitPositionMeans(recruits, offseasonRecruits);
    const recruitingTeams = offseason?.teams ?? teams;
  const seasonTeamById = new Map(teams.map((team) => [String(team.tgid), team]));
  const logoByTgid = new Map(teamLogoRows.map((row) => [String(row.tgid), row.url]));
  const overrideByTgid = new Map(overrideRows.map((row) => [String(row.tgid), row.url]));
  const teamById = new Map(recruitingTeams.map((team) => {
    const tgid = String(team.tgid);
    const seasonTeam = seasonTeamById.get(tgid);
    return [tgid, {
      tgid,
      name: team.tdna || team.tmna,
      abbreviation: matchTeamAbbreviation(team.tdna, abbreviations) || team.tmab || team.tdna,
      cgid: team.cgid ?? seasonTeam?.cgid ?? null,
      logoUrl: overrideByTgid.get(tgid) || logoByTgid.get(tgid) || "",
    }];
  }));
  const eligibleTeamIds = new Set(teamById.keys());
  const classTeamById = new Map();
  for (const team of [...allTeamSeasons].sort((a, b) => b.seasonYear - a.seasonYear)) {
    const key = String(team.tgid);
    const current = classTeamById.get(key);
    if (!current || (team.seasonYear <= Number(sourceSeason)
      && (current.seasonYear > Number(sourceSeason) || team.seasonYear > current.seasonYear))) {
      classTeamById.set(key, team);
    }
  }
  const board = recruits.some((recruit) => recruit.interestedTeams.length || recruit.committed)
    ? recruits.filter((recruit) => recruit.interestedTeams.length || recruit.committed)
    : recruits;
  const sortRows = (a, b) => (b.overall ?? -1) - (a.overall ?? -1) || a.name.localeCompare(b.name) || a.prid - b.prid;
  const offseasonRows = offseasonRecruits.map((recruit) =>
    decorateRecruit(recruit, recruit.inSeason ? recruitStageLabel(recruit) : "Offseason",
      { offseasonRecord: true, teamById, hometowns, eligibleTeamIds })
  );
  const rankedOffseasonRows = rankOffseasonProspects(offseasonRows);
  const classRankingRows = classRankings.map((row) => {
    const team = teamById.get(String(row.tgid)) || classTeamById.get(String(row.tgid));
    const key = String(row.tgid);
    return {
      ...row,
      school: team?.name || team?.tdna || team?.tmna || `Team ${row.tgid}`,
      logoUrl: team?.logoUrl || overrideByTgid.get(key) || logoByTgid.get(key) || "",
      conferenceId: team?.cgid ?? null,
    };
  }).sort((a, b) => b.recruitingPointsHundredths - a.recruitingPointsHundredths
    || a.school.localeCompare(b.school, undefined, { sensitivity: "base" })
    || Number(a.tgid) - Number(b.tgid));
  let previousPoints;
  let previousRank = 0;
  classRankingRows.forEach((row, index) => {
    if (index === 0 || row.recruitingPointsHundredths !== previousPoints) previousRank = index + 1;
    row.rank = previousRank;
    previousPoints = row.recruitingPointsHundredths;
  });
  const offseasonSnapshotsById = new Map(rankedOffseasonRows.filter((recruit) => recruit.inSeason && !recruit.transfer)
    .map((recruit) => [recruit.prid, recruit]));
  const inSeasonRows = board.length
    ? board.map((recruit) => {
      const row = decorateRecruit(recruit, recruitStageLabel(recruit), { teamById, hometowns, eligibleTeamIds });
      const offseasonSnapshot = offseasonSnapshotsById.get(recruit.prid);
      return preferOffseasonRecruitDisplay(row, offseasonSnapshot);
    }).sort(sortRows)
    : rankedOffseasonRows.filter((recruit) => recruit.inSeason);
  return { inSeasonRows, offseasonRows: rankedOffseasonRows, classRankingRows, positionRatingMeans };
}
