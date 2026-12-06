const interestSlots = Array.from({ length: 8 }, (_, index) => String(index + 1).padStart(2, "0"));

export const RECRUIT_FIELDS = [
  "PRID", "FSPN", "LSPN", "PPOS", "RCHD", "STID", "POVR", "MSTG", "RCCM",
  ...interestSlots.flatMap((slot) => [`PT${slot}`, `PS${slot}`]),
];

let namesPromise;

export function loadRecruitNames() {
  // RCFN and RCLN from NEXT 27 v17.1 Dev B's STRMDATA.DB, indexed by SPSL.
  namesPromise ??= fetch(`${import.meta.env.BASE_URL}recruit-names.json`)
    .then((response) => {
      if (!response.ok) throw new Error("Could not load the recruit name lookup.");
      return response.json();
    })
    .catch((error) => {
      namesPromise = undefined;
      throw error;
    });
  return namesPromise;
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
