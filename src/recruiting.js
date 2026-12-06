import { RECRUIT_PITCH_FIELDS } from "./recruitTendency.js";

const interestSlots = Array.from({ length: 10 }, (_, index) => String(index + 1).padStart(2, "0"));
const inSeasonSlots = interestSlots.slice(0, 8);

export const RECRUIT_FIELDS = [
  "PRID", "FSPN", "LSPN", "PPOS", "SPSL", "RCHD", "STID", "POVR", "MSTG", "RCCM",
  ...RECRUIT_PITCH_FIELDS,
  ...inSeasonSlots.flatMap((slot) => [`PT${slot}`, `PS${slot}`]),
];

export const OFFSEASON_RECRUIT_TABLES = {
  RCPT: ["PRID", "PFNA", "PLNA", "PPOS", "POVR", "RATH", "PHGT", "PWGT", "PTEN", "RCHD", "STID", "RCCB"],
  RCPR: ["PRID", "PTCM", ...interestSlots.flatMap((slot) => [`PT${slot}`, `PS${slot}`])],
  RCYR: ["SEYR", "SEWN"],
  RCWK: ["PRID", "RCWK"],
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

export function readRecruitInterest(readNumber, { offseason = false } = {}) {
  return (offseason ? interestSlots : inSeasonSlots).flatMap((slot) => {
    const tgid = recruitingTeamId(readNumber(`PT${slot}`));
    if (tgid == null) return [];
    return [{ tgid, score: readNumber(`PS${slot}`) }];
  });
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
