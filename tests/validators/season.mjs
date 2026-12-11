import { compareRows, forSeason, gameKey, integer, senior } from "./source.mjs";
import { deriveTeamPerGameStats } from "../../src/features/teams/teamStatCalculations.js";

function projection(row, fields) {
  return Object.fromEntries(Object.keys(fields).map((field) => [field, row[field]]));
}

function compareSource(context, id, table, source, key, fields) {
  const expected = source.map((row) => Object.fromEntries(Object.entries(fields).map(([field, spec]) => {
    const [column, transform = integer] = Array.isArray(spec) ? spec : [spec];
    return [field, transform(row[column])];
  })));
  compareRows(context, id, table, forSeason(context, table), expected, (row) => row[key],
    (row) => projection(row, fields));
}

const trim = (value) => String(value ?? "").trim();

export function validateTeams(context) {
  compareSource(context, "TEAM-01", "teamSeasons", context.source.TEAM, "tgid", {
    tgid: ["TGID", String], cgid: ["CGID", String], tdna: ["TDNA", trim], tmna: ["TMNA", trim],
    tmab: ["TMAB", trim], tsna: ["TSNA", trim], tmpr: "TMPR", tcrk: "TCRK", ocap: "OCAP", dcap: "DCAP",
  });
  const source = context.source.TSSE.filter((row) => !senior(row.TGID));
  const expected = source.map(({ TGID, ...fields }) => {
    const stats = { tgid: TGID };
    for (const [key, raw] of Object.entries(fields)) {
      // The stored API has original keys alongside their lowercase aliases.
      const value = raw.trim() === "" ? null : Number.isFinite(Number(raw)) ? Number(raw) : raw.trim();
      stats[key] = value;
      stats[key.toLowerCase()] = value;
    }
    return stats;
  });
  const stored = forSeason(context, "teamStats").map(({ dynastyId, seasonYear, ...row }) => row);
  compareRows(context, "TSTAT-01", "teamStats", stored, expected, (row) => row.tgid);
  validateTeamPerGameStats(context);
}

function validateTeamPerGameStats(context) {
  const { report, scope } = context;
  const totals = new Map();
  for (const game of forSeason(context, "games")) {
    if (game.isExhibition || [game.homeTgid, game.awayTgid].includes("511") || game.homeTgid === game.awayTgid ||
        !Number.isFinite(game.homeScore) || !Number.isFinite(game.awayScore)) continue;
    for (const [tgid, pointsFor, pointsAgainst] of [
      [game.homeTgid, game.homeScore, game.awayScore], [game.awayTgid, game.awayScore, game.homeScore],
    ]) {
      const record = totals.get(tgid) ?? { games: 0, pointsFor: 0, pointsAgainst: 0 };
      record.games++;
      record.pointsFor += pointsFor;
      record.pointsAgainst += pointsAgainst;
      totals.set(tgid, record);
    }
  }
  const round = (value) => Number.isFinite(value) ? Math.round(value * 10) / 10 : null;
  const number = (row, key) => {
    const value = row[key] ?? Object.entries(row).find(([name]) => name.toLowerCase() === key.toLowerCase())?.[1];
    return Number.isFinite(Number(value)) ? Number(value) : 0;
  };
  for (const stats of forSeason(context, "teamStats")) {
    const gameTotals = totals.get(stats.tgid) ?? { games: 0, pointsFor: 0, pointsAgainst: 0 };
    const gp = gameTotals.games;
    const defPass = number(stats, "tsdp");
    const defRush = number(stats, "tsdy");
    const expected = {
      defTotYds: defPass + defRush,
      defPtsPerGame: gp ? round(gameTotals.pointsAgainst / gp) : null,
      offPtsPerGame: gp ? round(gameTotals.pointsFor / gp) : null,
      passYpg: gp ? round(number(stats, "tsop") / gp) : null,
      rushYpg: gp ? round(number(stats, "tsor") / gp) : null,
      totOffYpg: gp ? round(number(stats, "tsoy") / gp) : null,
      defTotYpg: gp ? round((defPass + defRush) / gp) : null,
      defPassYpg: gp ? round(defPass / gp) : null,
      defRushYpg: gp ? round(defRush / gp) : null,
      penPerGame: gp ? round(number(stats, "tspe") / gp) : null,
    };
    report.equal("TSTAT-02", { ...scope, table: "teamStats", entity: stats.tgid, field: "derived averages" },
      deriveTeamPerGameStats(stats, gameTotals), expected);
  }
}

export function validateCoaches(context) {
  const assigned = Map.groupBy(context.source.COCH.filter((row) => !senior(row.TGID)), (row) => row.CCID);
  // Rows without an assigned school only matter when no assigned record exists for that coach.
  const coaches = [...assigned.values()].map((rows) => rows.find((row) => row.TGID !== "511") ?? rows[0]);
  compareSource(context, "COACH-01", "coaches", coaches, "ccid", {
    ccid: ["CCID", String], tgid: ["TGID", String], firstName: ["CLFN", trim], lastName: ["CLLN", trim],
    hcPrestige: "CPRE", approval: "CCPO", storedTeamPrestige: "CTOP", playbookId: "CPID",
    runPassTendency: "COTR", defenseRunPassTendency: "CDTR", seasonWins: "CSWI", seasonLosses: "CSLO",
    careerWins: "CCWI", careerLosses: "CCLO", contractYear: "CCYR", contractLength: "CCFY",
    nationalTitles: "CNTW", conferenceTitles: "CCTW",
  });
}

const slot = (week, stage) => week + "/" + stage;
const sourceKickoff = (raw) => {
  const minutes = /^[0-9]+$/.test(raw ?? "") ? Number(raw) : -1;
  return minutes >= 0 && minutes <= 1439 ? minutes : null;
};

export function validateSchedule(context) {
  const bowls = new Map(context.source.BOWL.map((r) => [slot(r.SEWN, r.SGNM), r.BNME.trim()]));
  const actual = forSeason(context, "games");
  const expected = [];
  const pending = new Map();
  for (const row of context.source.SCHD) {
    const key = slot(row.SEWN, row.SGNM);
    const bowl = bowls.get(key);
    const exhibition = (senior(row.GHTG) && senior(row.GATG)) || /senior bowl/i.test(bowl ?? "");
    const assigned = row.GHTG !== "511" && row.GATG !== "511";
    if (!assigned && !exhibition) {
      // Deliberately validate allowed placeholders as a separate contract.
      if ((row.GHTG === "511") !== (row.GATG === "511")) pending.set(key, row);
      continue;
    }
    const complete = row.GSTA === "1" || row.GSTA === "2";
    expected.push({
      week: Number(row.SEWN), sgnm: Number(row.SGNM), homeTgid: row.GHTG, awayTgid: row.GATG,
      homeScore: complete ? Number(row.GHSC) : null, awayScore: complete ? Number(row.GASC) : null,
      kickoffMinutes: sourceKickoff(row.GTOD),
      isExhibition: exhibition, bowlName: bowl || (exhibition ? "Senior Bowl" : null),
    });
  }
  const select = (r) => ({
    week: r.week, sgnm: r.sgnm, homeTgid: r.homeTgid, awayTgid: r.awayTgid,
    homeScore: r.homeScore, awayScore: r.awayScore, isExhibition: Boolean(r.isExhibition),
    bowlName: r.bowlName ?? null, kickoffMinutes: r.kickoffMinutes ?? null,
  });
  compareRows(context, "GAME-01", "games",
    actual.filter((r) => r.isExhibition || (r.homeTgid !== "511" && r.awayTgid !== "511")), expected, gameKey, select);
  const excluded = actual.filter((r) => !r.isExhibition && (r.homeTgid === "511" || r.awayTgid === "511"));
  for (const row of excluded) {
    const original = pending.get(slot(row.week, row.sgnm));
    context.report.check("POST-01", { ...context.scope, table: "games", entity: gameKey(row) },
      original?.GHTG === row.homeTgid && original.GATG === row.awayTgid &&
      row.week >= 18 && row.homeScore == null && row.awayScore == null && Boolean(row.bowlName),
      { expected: "unplayed postseason slot with one known team", actual: select(row) });
  }
  const sourceSlots = new Set([...expected.map((game) => slot(game.week, game.sgnm)), ...pending.keys()]);
  const sourceBowls = [...bowls].filter(([id]) => sourceSlots.has(id)).map(([id, bnme]) => {
    const [sewn, sgnm] = id.split("/").map(Number);
    return { sewn, sgnm, bnme };
  });
  for (const row of expected.filter((game) => game.isExhibition)) {
    const stored = sourceBowls.find((bowl) => bowl.sewn === row.week && bowl.sgnm === row.sgnm);
    if (stored) stored.bnme = row.bowlName;
    else sourceBowls.push({ sewn: row.week, sgnm: row.sgnm, bnme: row.bowlName });
  }
  compareRows(context, "POST-01", "bowlGames", forSeason(context, "bowlGames"), sourceBowls,
    (r) => slot(r.sewn, r.sgnm), (r) => ({ sewn: r.sewn, sgnm: r.sgnm, bnme: r.bnme }));

  const requiredPlaceholders = context.source.SCHD.filter((row) => {
    const oneAssigned = (row.GHTG === "511") !== (row.GATG === "511");
    return oneAssigned && Number(row.SEWN) >= 19;
  }).map((row) => ({
    week: Number(row.SEWN), sgnm: Number(row.SGNM), homeTgid: row.GHTG, awayTgid: row.GATG,
    homeScore: null, awayScore: null, isExhibition: false,
    bowlName: bowls.get(slot(row.SEWN, row.SGNM)) || null,
    kickoffMinutes: sourceKickoff(row.GTOD),
  }));
  const actualPlaceholders = actual.filter((row) => !row.isExhibition &&
    ((row.homeTgid === "511") !== (row.awayTgid === "511")));
  compareRows(context, "POST-01", "required postseason placeholders", actualPlaceholders, requiredPlaceholders,
    gameKey, select);
}

export function validateStandings(context) {
  const teamsById = new Map(forSeason(context, "teamSeasons").map((r) => [r.tgid,
    { id: r.tgid, cgid: r.cgid, name: r.tdna, mascot: r.tmna }]));
  const games = forSeason(context, "games");
  const completed = games.filter((g) => !g.isExhibition && ![g.homeTgid, g.awayTgid].includes("511")
    && g.homeTgid !== g.awayTgid && Number.isFinite(g.homeScore) && Number.isFinite(g.awayScore));
  const confs = new Set([...teamsById.values()].map((t) => t.cgid));
  for (const conf of confs) {
    const standings = context.app.computeStandingsForConf(conf, {
      teamsById, gamesForSeason: games, teamLogoFor: () => "",
    });
    const expected = [...teamsById.values()].filter((team) => team.cgid === conf).map(({ id }) => {
      const outcomes = completed.flatMap((g) => g.homeTgid === id ? [[g.homeScore, g.awayScore, g.awayTgid]]
        : g.awayTgid === id ? [[g.awayScore, g.homeScore, g.homeTgid]] : []);
      const conference = outcomes.filter(([, , opponent]) => teamsById.get(opponent)?.cgid === conf);
      const wins = (rows) => rows.filter(([pf, pa]) => pf > pa).length;
      const losses = (rows) => rows.filter(([pf, pa]) => pf < pa).length;
      const ties = (rows) => rows.length - wins(rows) - losses(rows);
      return {
        id, OverallW: wins(outcomes), OverallL: losses(outcomes), OverallT: ties(outcomes),
        ConfW: wins(conference), ConfL: losses(conference), ConfT: ties(conference),
        PF: outcomes.reduce((total, [pf]) => total + pf, 0), PA: outcomes.reduce((total, [, pa]) => total + pa, 0),
      };
    });
    compareRows(context, "REC-01", "standings", standings, expected, (row) => row.id,
      (row) => projection(row, expected[0]));
  }
}

export function validateCareers(context) {
  const { state, scope, app, report } = context;
  const games = state.games.filter((r) => r.dynastyId === scope.dynastyId);
  const byTeam = app.buildTeamSeasonWinLossMap(games);
  const byCoach = Map.groupBy(state.coaches.filter((r) => r.dynastyId === scope.dynastyId), (r) => r.ccid);

  const coachRows = state.coaches.filter((r) => r.dynastyId === scope.dynastyId);
  const firstSeasonByCoach = new Map();
  for (const coach of coachRows) {
    const prior = firstSeasonByCoach.get(coach.ccid);
    if (!prior || coach.seasonYear < prior.seasonYear) firstSeasonByCoach.set(coach.ccid, coach);
  }
  const expectedBases = [...firstSeasonByCoach.values()].map((coach) => ({
    ccid: coach.ccid, baseSeasonYear: coach.seasonYear,
    baseWins: Number.isFinite(Number(coach.careerWins)) ? Number(coach.careerWins) : 0,
    baseLosses: Number.isFinite(Number(coach.careerLosses)) ? Number(coach.careerLosses) : 0,
  }));
  const bases = state.coachCareerBases.filter((r) => r.dynastyId === scope.dynastyId);
  compareRows(context, "COACH-02", "coachCareerBases", bases, expectedBases, (r) => r.ccid,
    (r) => [r.baseSeasonYear, r.baseWins, r.baseLosses]);

  const completedBySeasonTeam = new Map();
  for (const game of games) {
    if (game.isExhibition || [game.homeTgid, game.awayTgid].includes("511") ||
        game.homeTgid === game.awayTgid || !Number.isFinite(game.homeScore) || !Number.isFinite(game.awayScore)) continue;
    for (const [team, pointsFor, pointsAgainst] of [
      [game.homeTgid, game.homeScore, game.awayScore], [game.awayTgid, game.awayScore, game.homeScore],
    ]) {
      const key = `${game.seasonYear}|${team}`;
      const record = completedBySeasonTeam.get(key) ?? { wins: 0, losses: 0 };
      if (pointsFor > pointsAgainst) record.wins++;
      else if (pointsFor < pointsAgainst) record.losses++;
      completedBySeasonTeam.set(key, record);
    }
  }

  for (const base of bases) {
    const seasons = byCoach.get(base.ccid) ?? [];
    const record = { wins: base.baseWins ?? 0, losses: base.baseLosses ?? 0 };
    for (const coach of seasons.filter((r) => r.seasonYear > base.baseSeasonYear && r.seasonYear <= scope.year && r.tgid !== "511")) {
      const seasonRecord = completedBySeasonTeam.get(`${coach.seasonYear}|${coach.tgid}`);
      if (seasonRecord) {
        record.wins += seasonRecord.wins;
        record.losses += seasonRecord.losses;
      }
    }
    report.equal("COACH-03", { ...scope, entity: base.ccid, table: "coachCareerBases" },
      app.computeCoachCareerRecord({ coachSeasons: seasons, teamSeasonWinLossByKey: byTeam,
        baseSeasonYear: base.baseSeasonYear, baseWins: base.baseWins, baseLosses: base.baseLosses,
        asOfSeasonYear: scope.year }), record);
  }
}
