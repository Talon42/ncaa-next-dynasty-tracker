import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import PageHeader from "../../components/PageHeader";
import { db, getImportedSeasonYears } from "../../database/db";
import { hasSeasonGameResult } from "../../domain/games/gameResults";
import { loadDynastyGames } from "../../services/dynastyGames";
import { loadTeamLogos } from "../../services/logoService";
import { pickTeamPrimaryColor } from "../../services/teamColorService";
import { buildWeeklyEdition, getEditionWeeks } from "./weeklyEdition";

const weekLabel = (week) => week === 0 ? "Preseason" : `Week ${week}`;

function useSeasonYears(dynastyId) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    let active = true;
    if (dynastyId) getImportedSeasonYears(dynastyId).then(
      (years) => active && setResult({ dynastyId, years }),
      () => active && setResult({ dynastyId, error: true }),
    );
    return () => { active = false; };
  }, [dynastyId]);
  return result?.dynastyId === dynastyId ? result : null;
}

function useEditionData(dynastyId, year) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!dynastyId || year == null) return undefined;
    let active = true;
    const scope = { dynastyId, seasonYear: year };
    Promise.all([
      loadDynastyGames(dynastyId, year),
      db.teamSeasons.where(scope).toArray(),
      db.coaches.where(scope).toArray(),
      loadTeamLogos(dynastyId).catch(() => []),
    ]).then(([games, teams, coaches, logos]) => {
      if (active) setResult({ dynastyId, year, games,
        names: new Map(teams.map((team) => [String(team.tgid), team.tdna || team.tmna])),
        userTeamIds: coaches.filter((coach) => coach.isUser).map((coach) => String(coach.tgid)),
        logos: new Map(logos.filter(Boolean).map((logo) => [String(logo.tgid), logo.url])),
      });
    }, () => {
      if (active) setResult({ dynastyId, year, error: true });
    });
    return () => { active = false; };
  }, [dynastyId, year]);
  return result?.dynastyId === dynastyId && result?.year === year ? result : null;
}

const displayName = (names, id) => names.get(String(id)) || `Team ${id}`;

function teamGame(game, teamId, names, { showResult = true } = {}) {
  const home = String(game.homeTgid) === teamId;
  const opponent = displayName(names, home ? game.awayTgid : game.homeTgid);
  const matchup = `${home ? "vs." : "at"} ${opponent}`;
  if (!showResult || !hasSeasonGameResult(game)) return matchup;
  const us = home ? game.homeScore : game.awayScore;
  const them = home ? game.awayScore : game.homeScore;
  const outcome = Number(us) === Number(them) ? "T" : Number(us) > Number(them) ? "W" : "L";
  return `${outcome} ${us}–${them} ${matchup}`;
}

function TeamOverview({ teams, data, year, isPreseason, week }) {
  const teamName = teams.length === 1 ? data.names.get(teams[0].teamId) : null;
  const [theme, setTheme] = useState(null);
  useEffect(() => {
    let active = true;
    if (teamName) pickTeamPrimaryColor(teamName).then(
      (color) => active && setTheme({ teamName, color }),
      () => {},
    );
    return () => { active = false; };
  }, [teamName]);
  const color = theme?.teamName === teamName ? theme.color : null;
  if (!teams.length) return (
    <section className="dynastyHomeTeam">
      <h2>Your dynasty team</h2><p className="kicker">No user-controlled team was found in this season’s save.</p>
    </section>
  );
  return <section className="dynastyHomeTeam" aria-labelledby="dynasty-home-team"
    style={color ? { "--dynasty-home-team-color": color } : undefined}>
    <h2 className="dynastyHomeKicker" id="dynasty-home-team">{teams.length === 1 ? "Your dynasty team" : "Your dynasty teams"}</h2>
    {teams.map(({ teamId, current, last, next, record }) => (
      <article className="dynastyHomeTeamRow" key={teamId}>
        <div className="dynastyHomeIdentity">
          {data.logos.get(teamId) && <img src={data.logos.get(teamId)} alt="" />}
          <h3><Link to={`/team/${teamId}?season=${year}`}>{displayName(data.names, teamId)}</Link></h3>
          <span className="dynastyHomeRecord" aria-label={`Record ${record}`}>{record}</span>
        </div>
        <dl className="dynastyHomeTeamFacts">
          <div><dt>Last game</dt><dd>{last ? teamGame(last, teamId, data.names) : "No final yet"}</dd></div>
          <div><dt>{isPreseason ? "Phase" : "This week"}</dt><dd>{isPreseason ? "Preseason" : current.length ?
            current.map((game) => <span key={`${game.homeTgid}:${game.awayTgid}`}>{teamGame(game, teamId, data.names)}</span>) :
            (next && week < next.week ? "No game scheduled" : "No matchup on file")}</dd></div>
          <div><dt>{isPreseason ? "Season opener" : "Next game"}</dt><dd>{next ?
            <>{teamGame(next, teamId, data.names, { showResult: false })} <span className="kicker">· Week {next.week}</span></> :
            "No upcoming matchup on file"}</dd></div>
        </dl>
        <Link className="dynastyHomeTeamLink" to={`/team/${teamId}?season=${year}`}>Team profile <span aria-hidden="true">↗</span></Link>
      </article>
    ))}
  </section>;
}

function MagazineCover({ cover, names }) {
  const team = cover && names.get(cover.teamId);
  return <section className="dynastyHomeCover" aria-labelledby="dynasty-home-cover">
    <h2 className="dynastyHomeKicker" id="dynasty-home-cover">Weekly magazine{team ? ` · ${team}` : ""}</h2>
    {cover ? <><h3>{cover.headline}</h3>{cover.summary && <p>{cover.summary}</p>}</> :
      <p className="kicker">No magazine cover was saved for this week.</p>}
  </section>;
}

function LeagueScore({ game, names }) {
  const home = displayName(names, game.homeTgid);
  const away = displayName(names, game.awayTgid);
  return <div className="dynastyHomeScore">
    <span>{away}</span><strong>{game.awayScore}</strong>
    <span>{home}</span><strong>{game.homeScore}</strong>
  </div>;
}

function LeagueUpdates({ games, matchups, names, finalsWeek, week, year, isPreseason }) {
  const scheduleUrl = (gameWeek) => `/schedule?season=${year}&week=${gameWeek}`;
  return <section className="dynastyHomeLeague" aria-labelledby="dynasty-home-league">
    <h2 id="dynasty-home-league">Around the league</h2>
    {games.length > 0 && <div>
      <h3 className="dynastyHomeKicker">Notable finals · Week {finalsWeek}</h3>
      <ul>{games.map((game) => <li key={`${game.homeTgid}:${game.awayTgid}`}><LeagueScore game={game} names={names} /></li>)}</ul>
      {finalsWeek !== week && <Link to={scheduleUrl(finalsWeek)}>See Week {finalsWeek} results</Link>}
    </div>}
    {matchups.length > 0 && <div>
      <h3 className="dynastyHomeKicker">On the schedule · Week {week}</h3>
      <ul>{matchups.map((game) => <li key={`${game.homeTgid}:${game.awayTgid}`}>
        {displayName(names, game.awayTgid)} <span className="kicker">at</span> {displayName(names, game.homeTgid)}
      </li>)}</ul>
    </div>}
    {!games.length && !matchups.length && <p className="kicker">{isPreseason ? "Regular-season play has not started in this edition." : "No league matchups are available for this week."}</p>}
    <Link className="dynastyHomeSchedule" to={isPreseason ? `/schedule?season=${year}` : scheduleUrl(week)}>View full Schedule / Results <span aria-hidden="true">↗</span></Link>
  </section>;
}

export default function DynastyHome({ dynasty }) {
  const [params, setParams] = useSearchParams();
  const seasons = useSeasonYears(dynasty?.id);
  const years = seasons?.years ?? [];
  const loaded = dynasty?.loadedSaveStatus ?? dynasty?.lastDynastyImport;
  const currentYear = years.includes(loaded?.seasonYear) ? loaded.seasonYear : Math.max(...years);
  const requestedYear = Number(params.get("editionSeason"));
  const year = years.includes(requestedYear) ? requestedYear : (Number.isFinite(currentYear) ? currentYear : null);
  const data = useEditionData(dynasty?.id, year);
  const covers = dynasty?.magazineEditions?.[year];
  const isLoadedYear = loaded?.seasonYear === year;
  const throughWeek = isLoadedYear && Number.isInteger(loaded.week) ? loaded.week : Math.max(
    ...Object.keys(covers ?? {}).map(Number),
    ...(data?.games ?? []).filter(hasSeasonGameResult).map((game) => game.week),
  );
  const weeks = getEditionWeeks({ games: data?.games ?? [], covers, throughWeek });
  const requestedWeek = params.has("editionWeek") ? Number(params.get("editionWeek")) : null;
  const week = weeks.includes(requestedWeek) ? requestedWeek : weeks[0];
  const isCurrent = isLoadedYear && currentYear === year && week === loaded?.week;
  const title = isCurrent && loaded?.label ? loaded.label : (week == null ? "Dynasty Home" : weekLabel(week));
  const teamIds = data?.userTeamIds?.length ? data.userTeamIds : (isLoadedYear ? loaded?.userTeamIds ?? [] : []);
  const edition = data?.games && week != null ? buildWeeklyEdition({
    games: data.games, covers, week, userTeamIds: teamIds, isHistorical: !isCurrent, isPreseason: week === 0,
  }) : null;

  function selectSeason(event) {
    setParams({ editionSeason: event.target.value }, { replace: true });
  }
  function selectWeek(event) {
    setParams({ editionSeason: String(year), editionWeek: event.target.value }, { replace: true });
  }

  return <div className="dynastyHome">
    <div className="dynastyHomeHeading">
      <PageHeader category="Dynasty Home" context={year != null ? `${year} Season` : undefined} title={title} />
      {edition && <div className="dynastyHomeControls">
        {years.length > 1 && <label>Season<select value={year} onChange={selectSeason}>
          {[...years].sort((a, b) => b - a).map((item) => <option key={item} value={item}>{item}</option>)}
        </select></label>}
        <label>Edition<select value={week} onChange={selectWeek}>
          {weeks.map((item) => <option key={item} value={item}>
            {isLoadedYear && item === loaded?.week ? `${loaded.label || weekLabel(item)} (current)` : weekLabel(item)}
          </option>)}
        </select></label>
      </div>}
    </div>
    {seasons?.error || data?.error ? <p role="alert">Could not load the weekly edition. Try opening Dynasty Home again.</p> :
      !dynasty || (seasons && year == null) ? <p className="kicker">Connect a dynasty save and choose Refresh Dynasty to get your first weekly edition.</p> :
      !data ? <p className="kicker" role="status">Loading dynasty…</p> :
      !edition ? <p className="kicker">There is no weekly history for this imported season yet.</p> :
      <>
        <div className="dynastyHomeLead">
          <TeamOverview teams={edition.teams} data={data} year={year} isPreseason={week === 0} week={week} />
          <MagazineCover cover={edition.cover} names={data.names} />
        </div>
        <LeagueUpdates games={edition.leagueFinals} matchups={edition.leagueMatchups} names={data.names}
          finalsWeek={edition.finalsWeek} week={week} year={year} isPreseason={week === 0} />
      </>}
  </div>;
}
