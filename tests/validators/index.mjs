import { validateHonors } from "./honors.mjs";
import { validateRecruiting } from "./recruiting.mjs";
import { readSource, validateDecoder } from "./source.mjs";
import { validateCareers, validateCoaches, validateSchedule, validateStandings, validateTeams } from "./season.mjs";
import { validateLatest, validatePlayers, validateRollover } from "./players.mjs";

export async function validateTimeline(context) {
  const { scope, report, state, before } = context;
  context.source = readSource(context.decoded);
  validateDecoder(context);
  const dynasty = state.dynasties.find((r) => r.id === scope.dynastyId);
  report.equal("DYN-01", scope, [dynasty.currentYear, dynasty.lastDynastyImport.week, dynasty.dynastyPhase.name],
    [scope.year, scope.week, scope.phase]);
  if (!["offseason", "recruiting"].includes(scope.phase)) {
    validateTeams(context);
    validateSchedule(context);
    validateCoaches(context);
    validatePlayers(context);
    validateHonors(context);
  }
  validateRecruiting(context);
  validateStandings(context);
  validateCareers(context);
  validateLatest(context);
  if (before && context.fixture.roles?.includes("rollover")) {
    validateRollover(context);
    for (const table of ["games", "teamSeasons", "teamStats", "coaches", "bowlGames",
      "playerSeasonStats", "playerIdentitySeasonMap", "playerAwards", "playerAllAmericans2"]) {
      const prior = (rows) => rows.filter((r) => r.dynastyId === scope.dynastyId && r.seasonYear < scope.year);
      const updated = prior(state[table]);
      const original = prior(before[table]);
      report.equal("DYN-02", { ...scope, table, field: "prior season membership" }, updated.length, original.length);
      for (let i = 0; i < Math.min(original.length, updated.length); i++) {
        report.equal("DYN-02", { ...scope, table, entity: [original[i].seasonYear,
          original[i].pgid ?? original[i].ccid ?? original[i].tgid ?? original[i].week, i] }, updated[i], original[i]);
      }
    }
  }
}

export function validateTarget(context, suite) {
  context.source = readSource(context.decoded);
  if (suite === "teams" || suite === "all") validateTeams(context);
  if (suite === "games" || suite === "all") {
    validateSchedule(context);
    validateStandings(context);
  }
  if (suite === "players" || suite === "all") validatePlayers(context);
  if (suite === "coaches" || suite === "all") {
    validateCoaches(context);
    validateCareers(context);
  }
  if (suite === "awards" || suite === "all") validateHonors(context);
  if (suite === "recruiting" || suite === "all") validateRecruiting(context);
  validateLatest(context);
}
