import { adjustedRecruitOverall, recruitPositionGroup } from "./recruiting.js";

function recruitName(recruit) {
  return recruit.name || [recruit.firstName, recruit.lastName].filter(Boolean).join(" ")
    || `Recruit #${recruit.prid}`;
}

export function rankRecruitingProspects(prospects) {
  const derivedPositionRanks = new Map();
  const positionGroups = new Set(prospects.map((recruit) => recruitPositionGroup(recruit.position))
    .filter((group) => group >= 0));
  for (const group of positionGroups) {
    for (const transfer of [false, true]) {
      const players = prospects.filter((recruit) => recruitPositionGroup(recruit.position) === group
        && Boolean(recruit.transfer) === transfer)
        .sort((a, b) => adjustedRecruitOverall(b) - adjustedRecruitOverall(a)
          || recruitName(a).localeCompare(recruitName(b)) || Number(a.prid) - Number(b.prid));
      players.forEach((recruit, index) => {
        derivedPositionRanks.set(`${transfer}:${recruit.prid}`, recruit.positionRank ?? index + 1);
      });
    }
  }
  return prospects.map((recruit) => ({
    ...recruit,
    name: recruitName(recruit),
    positionRank: derivedPositionRanks.get(`${Boolean(recruit.transfer)}:${recruit.prid}`) ?? recruit.positionRank,
  })).sort((a, b) => (b.stars ?? -1) - (a.stars ?? -1)
    || adjustedRecruitOverall(b) - adjustedRecruitOverall(a)
    || (a.positionRank ?? Number.MAX_SAFE_INTEGER) - (b.positionRank ?? Number.MAX_SAFE_INTEGER)
    || recruitName(a).localeCompare(recruitName(b), undefined, { numeric: true, sensitivity: "base" })
    || Number(a.prid) - Number(b.prid));
}

export function rankFreshmanRecruitingClass(prospects) {
  return rankRecruitingBoard(prospects.filter((recruit) => !recruit.transfer));
}

export function rankRecruitingBoard(prospects) {
  let nationalRank = 0;
  return rankRecruitingProspects(prospects).map((recruit) => ({
    ...recruit,
    nationalRank: recruit.transfer ? null : ++nationalRank,
  }));
}
