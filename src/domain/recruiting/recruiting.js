import { RECRUIT_PITCH_FIELDS } from "./recruitTendency.js";
import { RECRUIT_RATING_FIELDS } from "./recruitRatings.js";

const interestSlots = Array.from({ length: 10 }, (_, index) => String(index + 1).padStart(2, "0"));
const inSeasonSlots = interestSlots.slice(0, 8);

export const RECRUIT_FIELDS = [
  "PRID", "FSPN", "LSPN", "PPOS", "SPSL", "RCHD", "STID", "POVR", "MSTG", "RCCM",
  ...RECRUIT_PITCH_FIELDS,
  ...inSeasonSlots.flatMap((slot) => [`PT${slot}`, `PS${slot}`]),
];

export const OFFSEASON_RECRUIT_TABLES = {
  RCTC: ["TGID", "RCTC", "RC1S", "RC2S", "RC3S", "RC4S", "RC5S", "RCT1", "RVRP"],
  RCPT: ["PRID", "PFNA", "PLNA", "PPOS", "POVR", "RATH", "PHGT", "PWGT", "PTEN", "RCHD", "STID", "RCCB", "RCRK",
    ...RECRUIT_RATING_FIELDS],
  RCPR: ["PRID", "PTCM", ...interestSlots.flatMap((slot) => [`PT${slot}`, `PS${slot}`])],
  RCYR: ["SEYR", "SEWN"],
  RCWK: ["PRID", "RCWK", "TGID", "RCCM"],
};
export const TRANSFER_FIELDS = ["PGID", "PTID"];

let lookupsPromise;

export function loadRecruitLookups() {
  // RCFN, RCLN, and RCAT data from NEXT 27 v17.1 Dev B's STRMDATA.DB, indexed by SPSL.
  const files = ["recruit-names.json", "recruit-measurements.json", "recruit-tendency-ratings.json"];
  lookupsPromise ??= Promise.all(files.map(async (file) => {
    const response = await fetch(`${import.meta.env.BASE_URL}${file}`);
    if (!response.ok) throw new Error(`Could not load ${file}.`);
    return response.json();
  })).then(([names, measurements, tendencyRatings]) => ({ names, measurements, tendencyRatings })).catch((error) => {
    lookupsPromise = undefined;
    throw error;
  });
  return lookupsPromise;
}

export function recruitingTeamId(value) {
  return Number.isInteger(value) && value >= 0 && value < 511 ? String(value) : null;
}

export function normalizeOffseasonRecruitInterests(interestedTeams, eligibleTeamIds) {
  const eligible = new Set(Array.from(eligibleTeamIds ?? [], String));
  const byTeam = new Map();
  for (const entry of interestedTeams ?? []) {
    const tgid = String(entry?.tgid ?? "").trim();
    const score = entry?.score;
    if (!tgid || !eligible.has(tgid) || !Number.isFinite(score)) continue;
    const current = byTeam.get(tgid);
    if (!current || score > current.score) byTeam.set(tgid, { tgid, score });
  }
  return [...byTeam.values()].sort((a, b) => b.score - a.score || Number(a.tgid) - Number(b.tgid));
}

export function readRecruitInterest(readNumber, { offseason = false, eligibleTeamIds } = {}) {
  const interests = (offseason ? interestSlots : inSeasonSlots).flatMap((slot) => {
    const tgid = recruitingTeamId(readNumber(`PT${slot}`));
    if (tgid == null) return [];
    return [{ tgid, score: readNumber(`PS${slot}`) }];
  });
  return offseason ? normalizeOffseasonRecruitInterests(interests, eligibleTeamIds) : interests;
}

export function recruitPositionGroup(position) {
  const ppos = Number(position);
  if (ppos === 0) return 0;
  if (ppos === 1 || ppos === 2) return 1;
  if (ppos === 3) return 2;
  if (ppos === 4) return 3;
  if (ppos >= 5 && ppos <= 9) return 4;
  if (ppos >= 10 && ppos <= 12) return 5;
  if (ppos >= 13 && ppos <= 15) return 6;
  if (ppos >= 16 && ppos <= 18) return 7;
  if (ppos === 19) return 8;
  if (ppos === 20) return 9;
  return -1;
}

export function recruitPositionBonus(position) {
  const group = recruitPositionGroup(position);
  if (group === 0) return 1;
  if (group === 4 || group === 6) return 2;
  return 0;
}

export function adjustedRecruitOverall(recruit) {
  const overall = Number.isFinite(recruit?.overall) ? recruit.overall : -1;
  return overall + recruitPositionBonus(recruit?.position);
}

export function recruitStars(overall) {
  if (!Number.isInteger(overall) || overall < 0) return null;
  // Bands observed in NEXT 27 saves. The first and last bands extend to the field limits.
  return 1 + [22, 30, 36, 44].filter((minimum) => overall >= minimum).length;
}

export function recruitStageLabel({ stage, committed, interestedTeams }) {
  if (committed) return "Committed";
  if (stage === 0) return interestedTeams.length ? "Top 8" : "Open";
  return { 1: "Top 5", 2: "Top 3", 3: "Final stage" }[stage] ?? "—";
}
