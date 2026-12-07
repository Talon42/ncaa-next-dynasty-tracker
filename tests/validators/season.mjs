import { compareRows, forSeason, gameKey, integer, senior } from "./source.mjs";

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
    tmab: ["TMAB", trim], tmpr: "TMPR", tcrk: "TCRK", ocap: "OCAP", dcap: "DCAP",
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
      isExhibition: exhibition, bowlName: bowl || (exhibition ? "Senior Bowl" : null),
    });
  }
  const select = (r) => ({
    week: r.week, sgnm: r.sgnm, homeTgid: r.homeTgid, awayTgid: r.awayTgid,
    homeScore: r.homeScore, awayScore: r.awayScore, isExhibition: Boolean(r.isExhibition),
    bowlName: r.bowlName ?? null,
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
  const slotKeys = new Set(actual.map((row) => slot(row.week, row.sgnm)));
  const sourceBowls = [...bowls].filter(([id]) => slotKeys.has(id)).map(([id, bnme]) => {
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
  for (const base of state.coachCareerBases.filter((r) => r.dynastyId === scope.dynastyId)) {
    const seasons = byCoach.get(base.ccid) ?? [];
    const record = { wins: base.baseWins ?? 0, losses: base.baseLosses ?? 0 };
    for (const coach of seasons.filter((r) => r.seasonYear > base.baseSeasonYear && r.seasonYear <= scope.year && r.tgid !== "511")) {
      for (const game of games.filter((g) => g.seasonYear === coach.seasonYear && !g.isExhibition
        && ![g.homeTgid, g.awayTgid].includes("511") && g.homeTgid !== g.awayTgid
        && Number.isFinite(g.homeScore) && Number.isFinite(g.awayScore))) {
        if (![game.homeTgid, game.awayTgid].includes(coach.tgid)) continue;
        const margin = (game.homeTgid === coach.tgid ? 1 : -1) * (game.homeScore - game.awayScore);
        if (margin > 0) record.wins++;
        if (margin < 0) record.losses++;
      }
    }
    report.equal("COACH-03", { ...scope, entity: base.ccid, table: "coachCareerBases" },
      app.computeCoachCareerRecord({ coachSeasons: seasons, teamSeasonWinLossByKey: byTeam,
        baseSeasonYear: base.baseSeasonYear, baseWins: base.baseWins, baseLosses: base.baseLosses,
        asOfSeasonYear: scope.year }), record);
  }
}
