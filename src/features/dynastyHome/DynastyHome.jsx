import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import PageHeader from "../../components/PageHeader";
import { db, getImportedSeasonYears } from "../../database/db";
import { positionLabel } from "../../domain/players/playerStatsUtils";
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
        pollRanks: new Map(teams.flatMap((team) => {
          const rank = Number(team.tcrk);
          return rank >= 1 && rank <= 25 ? [[String(team.tgid), rank]] : [];
        })),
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

function CoverGlyph() {
  return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
    <rect x="4" y="4" width="16" height="16" rx="1" /><path d="M8 8h8m-8 4h3m-3 4h8m-3-4h3" />
  </svg>;
}

function TeamMark({ teamId, logos, className }) {
  const src = logos.get(String(teamId));
  return src ? <img className={className} src={src} alt="" onError={(event) => { event.currentTarget.hidden = true; }} /> : null;
}

function MagazineCover({ cover, names, logos }) {
  const team = cover && names.get(cover.teamId);
  const game = cover?.game;
  const sides = game ? [
    { id: game.awayTeamId, side: "away", final: game.awayScore },
    { id: game.homeTeamId, side: "home", final: game.homeScore },
  ] : [];
  return <section className="dynastyHomeCover" aria-labelledby="dynasty-home-cover">
    {cover && <TeamMark teamId={cover.teamId} logos={logos} className="dynastyHomeCoverWatermark" />}
    <h2 className="dynastyHomeKicker" id="dynasty-home-cover"><CoverGlyph /> Weekly magazine{team ? ` · ${team}` : ""}</h2>
    {cover ? <>
      <h3>{cover.headline}</h3>
      {cover.summary && <p>{cover.summary}</p>}
      {cover.featuredPlayer && <div className="dynastyHomeCoverFeature">Featured player <strong>{cover.featuredPlayer}</strong></div>}
      {game && <div className="dynastyHomeCoverGame">
        <div className="dynastyHomeKicker">Featured game · Week {game.week} · Final</div>
        <div className="dynastyHomeCoverTeams">{sides.map(({ id, final }) =>
          <div key={id}><TeamMark teamId={id} logos={logos} /><span>{displayName(names, id)}</span><strong>{final}</strong></div>
        )}</div>
        {!!game.periods?.length && <details className="dynastyHomeDetails">
          <summary>Scoring by quarter</summary>
          <div className="dynastyHomeBoxScroll"><table aria-label="Featured game scoring by quarter">
            <thead><tr><th scope="col">Team</th>{game.periods.map(({ period }) =>
              <th scope="col" key={period}>{period <= 4 ? `Q${period}` : `OT${period > 5 ? period - 4 : ""}`}</th>
            )}<th scope="col">Final</th></tr></thead>
            <tbody>{sides.map(({ id, side, final }) =>
              <tr key={id}><th scope="row">{displayName(names, id)}</th>{game.periods.map((point) =>
                <td key={point.period}>{point[side]}</td>
              )}<td>{final}</td></tr>
            )}</tbody>
          </table></div>
        </details>}
      </div>}
    </> : <p className="kicker">No magazine cover was saved for this week.</p>}
  </section>;
}

function RankedTeam({ id, data }) {
  const rank = data.pollRanks.get(String(id));
  return <span>{rank && <small className="dynastyHomeRank">#{rank} </small>}{displayName(data.names, id)}</span>;
}

function LeagueScore({ game, data }) {
  return <div className="dynastyHomeScore">
    <RankedTeam id={game.awayTgid} data={data} /><strong>{game.awayScore}</strong>
    <RankedTeam id={game.homeTgid} data={data} /><strong>{game.homeScore}</strong>
  </div>;
}

function ExpandableRows({ items, label, render }) {
  const visibleCount = 5;
  return <>
    <ul>{items.slice(0, visibleCount).map(render)}</ul>
    {items.length > visibleCount && <details className="dynastyHomeDetails">
      <summary>Show {items.length - visibleCount} more {label}</summary>
      <ul>{items.slice(visibleCount).map(render)}</ul>
    </details>}
  </>;
}

function LeagueUpdates({ games, matchups, data, finalsWeek, week, year, isPreseason }) {
  const scheduleUrl = (gameWeek) => `/schedule?season=${year}&week=${gameWeek}`;
  const gameKey = (game) => `${game.week}:${game.homeTgid}:${game.awayTgid}`;
  return <section className="dynastyHomeLeague" aria-labelledby="dynasty-home-league">
    <h2 id="dynasty-home-league">Around the league <span>Top 25</span></h2>
    <p className="dynastyHomeLeagueNote kicker">Rankings use the latest imported Coaches Poll for this season.</p>
    {games.length > 0 && <div>
      <h3 className="dynastyHomeKicker">Final scores · Week {finalsWeek}</h3>
      <ExpandableRows items={games} label="finals" render={(game) =>
        <li key={gameKey(game)}><LeagueScore game={game} data={data} /></li>} />
      {finalsWeek !== week && <Link to={scheduleUrl(finalsWeek)}>See Week {finalsWeek} results</Link>}
    </div>}
    {matchups.length > 0 && <div>
      <h3 className="dynastyHomeKicker">On the schedule · Week {week}</h3>
      <ExpandableRows items={matchups} label="matchups" render={(game) =>
        <li key={gameKey(game)}><RankedTeam id={game.awayTgid} data={data} /> <span className="kicker">at</span> <RankedTeam id={game.homeTgid} data={data} /></li>} />
    </div>}
    {!games.length && !matchups.length && <p className="kicker">{isPreseason ? "Regular-season play has not started in this edition." :
      (data.pollRanks.size ? "No Top 25 matchups are available for this week." : "No Coaches Poll is available for this season.")}</p>}
    <Link className="dynastyHomeSchedule" to={isPreseason ? `/schedule?season=${year}` : scheduleUrl(week)}>View full Schedule / Results <span aria-hidden="true">↗</span></Link>
  </section>;
}

function NotableInjuries({ snapshot, logos }) {
  return <section className="dynastyHomeInjuries" aria-labelledby="dynasty-home-injuries">
    <h2 id="dynasty-home-injuries">Notable injuries <span>85+ OVR</span></h2>
    {snapshot ? <>
      <p className="kicker">Injury report from the latest refresh · {snapshot.seasonYear} · {weekLabel(snapshot.week)}</p>
      {snapshot.players.length ? <ExpandableRows items={snapshot.players} label="players" render={(player) =>
        <li key={player.sourcePlayerId ?? `${player.teamId}:${player.name}:${player.position}`}>
          <TeamMark teamId={player.teamId} logos={logos} />
          <strong>{player.name}</strong><span>{[positionLabel(player.position), player.teamName].filter(Boolean).join(" · ")}</span>
          <strong aria-label={`${player.overall} overall`}>{player.overall}</strong>
        </li>
      } /> : <p className="kicker">No injured players rated 85 or higher in the latest save.</p>}
    </> : <p className="kicker">Refresh Dynasty to load the injury report from the save.</p>}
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
    games: data.games, covers, week, userTeamIds: teamIds, pollRanks: data.pollRanks, isHistorical: !isCurrent, isPreseason: week === 0,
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
          <MagazineCover cover={edition.cover} names={data.names} logos={data.logos} />
        </div>
        <LeagueUpdates games={edition.leagueFinals} matchups={edition.leagueMatchups} data={data}
          finalsWeek={edition.finalsWeek} week={week} year={year} isPreseason={week === 0} />
        <NotableInjuries snapshot={dynasty.injurySnapshot} logos={data.logos} />
      </>}
  </div>;
}
