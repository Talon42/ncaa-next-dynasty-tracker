import { compareRows, forSeason, integer } from "./source.mjs";

export function reportRecruitingGaps(report) {
  report.issue("skip", "RECR-03", {}, { reason: "No final class ranking results in supplied saves" });
  report.issue("skip", "RECR-04", {}, { reason: "Transfer source links verified, but recruit-to-roster identity linkage is not asserted" });
}

export function validateRecruiting(context) {
  const { source, scope, report, state } = context;
  const ratingLookup = new Map((source.PRLU ?? []).map((row) => [integer(row.LUVL), integer(row.LURT)]));
  const decodeRating = (raw) => {
    const value = integer(raw);
    const decoded = value == null ? null : ratingLookup.get(value) ?? null;
    return Number.isInteger(decoded) && decoded >= 0 && decoded <= 99 ? decoded : null;
  };
  const offseasonRatingFields = [
    "PSPD", "PSTR", "PAWR", "PAGI", "PACC", "PCTH", "PCAR", "PJMP", "PBTK",
    "PTAK", "PTHP", "PTHA", "PPBK", "PRBK", "PKPR", "PKAC", "PSTA",
  ];
  if (source.MRCT && scope.phase !== "offseason") {
    const expected = source.MRCT.map((r) => ({
      prid: Number(r.PRID), position: integer(r.PPOS), overall: integer(r.POVR), overallRating: decodeRating(r.POVR), stage: integer(r.MSTG),
      hometownId: integer(r.RCHD), stateId: integer(r.STID), committed: r.RCCM === "1",
    }));
    const keys = ["prid", "position", "overall", "overallRating", "stage", "hometownId", "stateId", "committed"];
    compareRows(context, "RECR-01", "recruits", forSeason(context, "recruits"), expected, (r) => r.prid,
      (r) => keys.map((key) => r[key]));
  }
  if (!source.RCPT) return;
  const recruiting = new Map(source.RCPR.map((r) => [r.PRID, r]));
  const carried = new Set(source.RCWK.filter((r) => r.RCWK === "0").map((r) => r.PRID));
  const club = (value) => value != null && /^\d+$/.test(value) && Number(value) < 511 ? value : null;
  const transfers = new Map((source.TRAN ?? []).map((r) => [r.PGID, club(r.PTID)]));
  const expected = source.RCPT.map((r) => ({
    prid: Number(r.PRID), firstName: r.PFNA.trim(), lastName: r.PLNA.trim(), overall: integer(r.POVR),
    overallRating: decodeRating(r.POVR),
    ratings: Object.fromEntries(offseasonRatingFields.map((field) => [field, decodeRating(r[field])])),
    position: integer(r.PPOS), stars: integer(r.RCCB), positionRank: integer(r.RCRK),
    transfer: Number(r.PRID) >= 21000, transferFrom: Number(r.PRID) >= 21000 ? transfers.get(r.PRID) ?? null : null,
    inSeason: Number(r.PRID) < 21000 && carried.has(r.PRID), committedTeamId: club(recruiting.get(r.PRID)?.PTCM),
  }));
  const stored = forSeason(context, "offseasonRecruits");
  compareRows(context, "RECR-02", "offseasonRecruits", stored, expected,
    (r) => r.prid, (r) => Object.keys(expected[0]).map((key) => r[key]));
  const teams = new Set(source.TEAM.map((r) => r.TGID));
  for (const r of stored) {
    const row = recruiting.get(String(r.prid));
    const scores = new Map();
    for (let slot = 1; slot <= 10; slot++) {
      const suffix = String(slot).padStart(2, "0");
      const team = row?.["PT" + suffix];
      const score = integer(row?.["PS" + suffix]);
      if (teams.has(team) && score != null) scores.set(team, Math.max(score, scores.get(team) ?? -Infinity));
    }
    const interests = [...scores].sort(([teamA, scoreA], [teamB, scoreB]) => scoreB - scoreA || Number(teamA) - Number(teamB))
      .map(([tgid, score]) => ({ tgid, score }));
    report.equal("RECR-02", { ...scope, table: "offseasonRecruits", entity: r.prid, field: "interest" },
      r.interestedTeams, interests);
  }
  const dynasty = state.dynasties.find((r) => r.id === scope.dynastyId);
  report.equal("RECR-02", scope, dynasty.offseasonRecruiting[scope.year]?.week, scope.recruitingWeek);
  if (context.before) {
    report.equal("RECR-02", { ...scope, table: "recruits", field: "prior MRCT archive" },
      state.recruits, context.before.recruits);
  }
}
