import { RECRUIT_PITCH_FIELDS } from "./recruitTendency.js";

const interestSlots = Array.from({ length: 8 }, (_, index) => String(index + 1).padStart(2, "0"));

export const RECRUIT_FIELDS = [
  "PRID", "FSPN", "LSPN", "PPOS", "SPSL", "RCHD", "STID", "POVR", "MSTG", "RCCM",
  ...RECRUIT_PITCH_FIELDS,
  ...interestSlots.flatMap((slot) => [`PT${slot}`, `PS${slot}`]),
];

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

export function readRecruitInterest(readNumber) {
  return interestSlots.flatMap((slot) => {
    const tgid = readNumber(`PT${slot}`);
    if (!Number.isInteger(tgid) || tgid < 0 || tgid >= 511) return [];
    return [{ tgid: String(tgid), score: readNumber(`PS${slot}`) }];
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
