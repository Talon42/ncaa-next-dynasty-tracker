import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { hasSeasonGameResult } from "../../domain/games/gameResults";
import { positionLabel } from "../../domain/players/playerStatsUtils";
import { pickTeamPrimaryColor } from "../../services/teamColorService";

const displayName = (names, id) => names.get(String(id)) || `Team ${id}`;
const gameKey = (game) => `${game.week}:${game.sgnm}:${game.homeTgid}:${game.awayTgid}`;

function teamGame(game, teamId, names) {
  const home = String(game.homeTgid) === teamId;
  const matchup = `${home ? "vs." : "at"} ${displayName(names, home ? game.awayTgid : game.homeTgid)}`;
  if (!hasSeasonGameResult(game)) return matchup;
  const us = Number(home ? game.homeScore : game.awayScore);
  const them = Number(home ? game.awayScore : game.homeScore);
  const outcome = us === them ? "T" : us > them ? "W" : "L";
  return `${outcome} ${us}–${them} ${matchup}`;
}

function TeamLeaders({ leaders = [], names, year }) {
  const leadersWithStats = leaders.filter(({ players }) => players.length);
  return <div className="dynastyHomeTeamPane">
    <h4>Player leaders</h4>
    <p className="dynastyHomeTeamMeta">Season totals</p>
    {leadersWithStats.length ? <ul>{leadersWithStats.map(({ key, title, players: [player] }) =>
      <li key={key}>
        <div>
          <small>{title}</small>
          <Link to={`/player/${player.playerUid}?season=${year}`}>{names.get(player.playerUid) || "Unnamed player"}</Link>
        </div>
        <strong>{player.value.toLocaleString("en-US")}</strong>
      </li>
    )}</ul> : <p className="kicker">No player stats yet.</p>}
  </div>;
}

function TeamStatSummary({ metrics = [], year }) {
  const ranked = metrics.some(({ rank }) => rank != null);
  return <div className="dynastyHomeTeamPane">
    <h4>Team stats</h4>
    <p className="dynastyHomeTeamMeta">Per game{ranked ? " · FBS rank" : ""}</p>
    {metrics.length ? <ul>{metrics.map(({ key, label, value, rank }) =>
      <li key={key}>
        <span>{label}</span>
        <div className="dynastyHomeTeamStatValue"><strong>{value.toFixed(1)}</strong>
          {rank != null && <span aria-label={`FBS rank ${rank}`}>#{rank}</span>}
        </div>
      </li>
    )}</ul> : <p className="kicker">No completed games yet.</p>}
    {metrics.length > 0 && <Link className="dynastyHomeTeamLink" to={`/team-stats?season=${year}`}>All team stats <span aria-hidden="true">↗</span></Link>}
  </div>;
}

function TeamUpcoming({ games, teamId, data, year }) {
  const render = (game) => {
    const home = String(game.homeTgid) === teamId;
    const opponent = String(home ? game.awayTgid : game.homeTgid);
    return <li key={gameKey(game)}>
      <div className="dynastyHomeTeamOpponent">
        {data.logos.get(opponent) && <img src={data.logos.get(opponent)} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />}
        <span>{home ? "vs." : "at"} <Link to={`/team/${opponent}?season=${year}`}>{displayName(data.names, opponent)}</Link></span>
      </div>
      <Link className="dynastyHomeTeamScheduleWeek" to={`/schedule?season=${year}&week=${game.week}`}>Week {game.week}</Link>
    </li>;
  };
  return <div className="dynastyHomeTeamPane">
    <h4>Upcoming schedule</h4>
    <p className="dynastyHomeTeamMeta">From the selected edition</p>
    {games.length ? <ul>{games.slice(0, 4).map(render)}</ul> : <p className="kicker">No upcoming games on the schedule.</p>}
    {games.length > 4 && <details className="dynastyHomeDetails dynastyHomeTeamMore">
      <summary>Show {games.length - 4} more games</summary>
      <ul>{games.slice(4).map(render)}</ul>
    </details>}
  </div>;
}

function TeamInjuries({ snapshot, teamId, year }) {
  const current = snapshot?.seasonYear === year ? snapshot : null;
  const full = Array.isArray(current?.additionalPlayers);
  const players = current ? [...current.players, ...(current.additionalPlayers ?? [])].filter((player) => String(player.teamId) === teamId) : [];
  const render = (player) => <li key={player.sourcePlayerId ?? player.name}>
    <div><span>{player.name}</span><small>{[positionLabel(player.position),
      player.overall != null && `${player.overall} OVR`].filter(Boolean).join(" · ")}</small></div>
    <span className="dynastyHomeInjuryDuration">{Number.isInteger(player.weeksRemaining)
      ? `${player.weeksRemaining} ${player.weeksRemaining === 1 ? "wk" : "wks"}` : "No return date"}</span>
  </li>;
  return <div className="dynastyHomeTeamPane">
    <h4>Injuries</h4>
    {current && <p className="dynastyHomeTeamMeta">{current.week === 0 ? "Preseason" : `Week ${current.week}`} · Estimated return</p>}
    {players.length > 0 && <ul>{players.slice(0, 4).map(render)}</ul>}
    {players.length > 4 && <details className="dynastyHomeDetails dynastyHomeTeamMore">
      <summary>Show {players.length - 4} more players</summary>
      <ul>{players.slice(4).map(render)}</ul>
    </details>}
    {full && !players.length && <p className="kicker">No injured players on the report.</p>}
    {!full && <p className="kicker">{current ? "Refresh Dynasty for the full report." : "No injury report is available for this season."}</p>}
  </div>;
}

export default function TeamOverview({ teams, data, year, isPreseason, snapshot }) {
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

  return <section className="dynastyHomeTeam" aria-labelledby="dynasty-home-team"
    style={color ? { "--dynasty-home-team-color": color } : undefined}>
    <h2 className="dynastyHomeKicker" id="dynasty-home-team">{teams.length > 1 ? "Your dynasty teams" : "Your dynasty team"}</h2>
    {!teams.length && <p className="kicker">No user-controlled team found this season.</p>}
    {teams.map(({ teamId, current, last, upcoming, record }) => (
      <article className="dynastyHomeTeamRow" key={teamId}>
        <div className="dynastyHomeTeamIntro">
          <div className="dynastyHomeIdentity">
            {data.logos.get(teamId) && <img src={data.logos.get(teamId)} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />}
            <h3><Link to={`/team/${teamId}?season=${year}`}>{displayName(data.names, teamId)}</Link></h3>
            <span className="dynastyHomeRecord" aria-label={`Record ${record}`}>{record}</span>
          </div>
          <dl className="dynastyHomeTeamFacts">
            <div><dt>Previous result</dt><dd>{last ? teamGame(last, teamId, data.names) : "No final yet"}</dd></div>
            <div><dt>{isPreseason ? "Phase" : "This week"}</dt><dd>{isPreseason ? "Preseason" : current.length ?
              current.map((game) => <span key={gameKey(game)}>{teamGame(game, teamId, data.names)}</span>) :
              "No game scheduled"}</dd></div>
          </dl>
        </div>
        <div className="dynastyHomeTeamPanels">
          <TeamLeaders leaders={data.stats?.teamLeaders.get(teamId)} names={data.stats?.names} year={year} />
          <TeamStatSummary metrics={data.teamMetrics.get(teamId)} year={year} />
          <TeamInjuries snapshot={snapshot} teamId={teamId} year={year} />
          <TeamUpcoming games={upcoming} teamId={teamId} data={data} year={year} />
        </div>
      </article>
    ))}
  </section>;
}
