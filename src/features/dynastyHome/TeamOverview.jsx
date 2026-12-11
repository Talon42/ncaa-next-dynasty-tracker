import { useEffect, useState } from "react";
import CardActionLink from "../../components/CardActionLink";
import ProfileLink from "../../components/football/ProfileLink";
import DashboardPlayerLink from "./DashboardPlayerLink";
import GameTiming from "../../components/football/GameTiming";
import TeamGamePreview from "./TeamGamePreview";
import SchoolRecruitingFocus, { useSchoolRecruiting } from "./SchoolRecruitingFocus";
import { schoolDashboardPhase, schoolPostseasonGames } from "./schoolDashboardPhase";
import SchoolSummary from "../../components/football/SchoolSummary";
import { getSpecialGameLabel } from "../../domain/games/namedRivalries";
import { injuryDurationLabel } from "../../domain/players/injuryDuration";
import { playerRosterLine } from "../../domain/players/playerStatsUtils";
import { pickTeamPrimaryColor } from "../../services/teamColorService";

const displayName = (names, id) => names.get(String(id)) || `Team ${id}`;
const gameKey = (game) => `${game.week}:${game.sgnm}:${game.homeTgid}:${game.awayTgid}`;

function TeamLeaders({ leaders = [], names, year }) {
  const leadersWithStats = leaders.filter(({ players }) => players.length);
  return <div className="dynastyHomeTeamPane dynastyHomeTeamPlayerLeaders">
    <h4>Player leaders</h4>
    {leadersWithStats.length ? <ul>{leadersWithStats.map(({ key, title, players: [player] }) => {
      const name = names.get(player.playerUid) || "Unnamed player";
      return <li key={key}>
        <div className="playerIdentityText">
          <span className="playerIdentitySecondary">{title}</span>
          <DashboardPlayerLink playerUid={player.playerUid} year={year} name={name} />
        </div>
        <div className="dynastyHomePlayerLeaderValue">
          <strong>{player.value.toLocaleString("en-US")}</strong>
          {player.rank != null
            ? <small aria-label={`Rank ${player.rank} among qualified players`}>#{player.rank}</small>
            : <small title="Does not meet the Player Stats qualification minimum">Not qualified</small>}
        </div>
      </li>;
    })}</ul> : <p className="kicker">No player stats yet.</p>}
  </div>;
}

function TeamStatSummary({ metrics = [], year }) {
  return <div className="dynastyHomeTeamPane">
    <h4>Team stats</h4>
    {metrics.length ? <ul>{metrics.map(({ key, label, value, rank }) =>
      <li key={key}>
        <span>{label}</span>
        <div className="dynastyHomeTeamStatValue"><strong title={`${label} per game`}>{value.toFixed(1)}</strong>
          {rank != null && <span aria-label={`FBS rank ${rank}`} title={`FBS rank ${rank}`}>#{rank}</span>}
        </div>
      </li>
    )}</ul> : <p className="kicker">No completed games yet.</p>}
    {metrics.length > 0 && <CardActionLink to={`/team-stats?season=${year}`}>All team stats</CardActionLink>}
  </div>;
}

function TeamUpcoming({ games, teamId, data, year }) {
  const render = (game) => {
    const home = String(game.homeTgid) === teamId;
    const opponent = String(home ? game.awayTgid : game.homeTgid);
    const label = getSpecialGameLabel(game, data.names);
    const team = displayName(data.names, opponent);
    return <li key={gameKey(game)}>
      <div>
        <div className="dynastyHomeTeamOpponent">
          {data.logos.get(opponent) && <img src={data.logos.get(opponent)} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />}
          <span className="dynastyHomeOpponentVenue">{home ? "vs." : "at"}</span>
          <ProfileLink className="playerIdentityPrimary" title={team} to={`/team/${opponent}?season=${year}`}>{team}</ProfileLink>
        </div>
        {label && <small className="dynastyHomeGameEvent">{label}</small>}
        <GameTiming kickoffMinutes={game.kickoffMinutes} />
      </div>
    </li>;
  };
  return <div className="dynastyHomeTeamPane dynastyHomeTeamSchedule">
    <h4>Upcoming schedule</h4>
    {games.length ? <ul>{games.map(render)}</ul> : <p className="kicker">No further games on the schedule.</p>}
  </div>;
}

function TeamInjuries({ snapshot: current, teamId, year, injuryProfiles }) {
  const full = Array.isArray(current?.additionalPlayers);
  const players = current ? [...current.players, ...(current.additionalPlayers ?? [])].filter((player) => String(player.teamId) === teamId) : [];
  const render = (player) => <li key={player.sourcePlayerId ?? player.name}>
    <div className="playerIdentityText">
      <DashboardPlayerLink playerUid={injuryProfiles.get(player.sourcePlayerId)} year={year} name={player.name} />
      <span className="playerIdentitySecondary">{[...playerRosterLine(player),
        player.overall != null && `${player.overall} OVR`].filter(Boolean).join(" · ")}</span>
    </div>
    <span className="dynastyHomeInjuryDuration">{injuryDurationLabel(player)}</span>
  </li>;
  return <div className="dynastyHomeTeamPane">
    <h4>Injuries</h4>
    {players.length > 0 && <ul>{players.slice(0, 4).map(render)}</ul>}
    {players.length > 4 && <details className="dynastyHomeDetails dynastyHomeTeamMore">
      <summary>Show {players.length - 4} more players</summary>
      <ul>{players.slice(4).map(render)}</ul>
    </details>}
    {full && !players.length && <p className="kicker">No injured players on the report.</p>}
    {!full && <p className="kicker">{current ? "Refresh Dynasty for the full report." : "No injury report was saved for this edition."}</p>}
  </div>;
}

export default function TeamOverview({ teams, data, year, editionWeek, isPreseason, snapshot, injuryProfiles, compact = false, mySchoolHref,
  savePhase, saveLabel, recruitingWeek, recruitingArchive, currentRecruitingWeek }) {
  const phase = schoolDashboardPhase({ savePhase, saveLabel, recruitingWeek, week: editionWeek, games: data.games });
  const recruitingFocus = phase === "recruiting" || phase === "offseason";
  const recruiting = useSchoolRecruiting(data.dynastyId, year, recruitingFocus,
    phase === "offseason" || (recruitingWeek === currentRecruitingWeek && Number(recruitingArchive?.week) === recruitingWeek));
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

  return <section className={`dynastyHomeTeam${compact ? " dynastyHomeTeamCompact" : " mySchoolDashboard"}`} aria-labelledby="dynasty-home-team"
    style={color ? { "--dynasty-home-team-color": color } : undefined}>
    <div className="mySchoolSectionHeading">
      <h2 className="dynastyHomeKicker" id="dynasty-home-team">{teams.length > 1 ? "Your dynasty teams" : "Your dynasty team"}</h2>
      {compact && !!teams.length && <CardActionLink to={mySchoolHref}>My School</CardActionLink>}
    </div>
    {!teams.length && <p className="kicker">No user-controlled team found this season.</p>}
    {teams.map(({ teamId, current, last, upcoming, record }) => {
      const postseason = phase === "postseason" ? schoolPostseasonGames(data.games, teamId, editionWeek) : null;
      return (
        <article className="dynastyHomeTeamRow" key={teamId}>
          <div className="dynastyHomeTeamIntro">
            <div className="dynastyHomeIdentity">
              {data.logos.get(teamId) && <img src={data.logos.get(teamId)} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />}
              <h3><ProfileLink to={`/team/${teamId}?season=${year}`}>{displayName(data.names, teamId)}</ProfileLink></h3>
              <span className="dynastyHomeRecord" aria-label={`Record ${record}`}>{record}</span>
            </div>
            {!recruitingFocus && !postseason && (isPreseason || !current.length) && <span className="kicker">{isPreseason ? "Preseason" : "No game this week"}</span>}
          </div>
          {!compact && <SchoolSummary team={data.teams.find((team) => String(team.tgid) === teamId)}
            coach={data.controlledCoaches.get(teamId)} />}
          {recruitingFocus ? <SchoolRecruitingFocus teamId={teamId} year={year} week={recruitingWeek}
            archive={recruitingArchive} data={data} recruiting={recruiting} compact={compact} /> : postseason ? (
            <section className="schoolPostseasonFocus" aria-label="Postseason path">
              <div className="schoolPhaseHeading">
                <h4>Postseason path</h4>
                {!compact && <CardActionLink to={`/postseason?season=${year}&tab=bowls`}>Postseason</CardActionLink>}
              </div>
              {postseason.last || postseason.next ? <TeamGamePreview last={postseason.last} next={postseason.next}
                teamId={teamId} data={data} year={year} editionWeek={editionWeek} compact={compact}
                showNextWeek={postseason.next?.week !== editionWeek} showEmpty={false}
                lastLabel="Postseason result" nextLabel="Next postseason game" /> : (
                <p className="kicker">No postseason matchup was assigned for this school.</p>
              )}
            </section>
          ) : <TeamGamePreview last={last} next={upcoming[0]} teamId={teamId} data={data} year={year} compact={compact}
            editionWeek={editionWeek} showNextWeek={!current.length} />}
          {!compact && <div className={`dynastyHomeTeamPanels${recruitingFocus || postseason ? " schoolPhaseTeamPanels" : ""}`}>
            <TeamLeaders leaders={data.stats?.teamLeaders.get(teamId)} names={data.stats?.names} year={year} />
            <TeamStatSummary metrics={data.teamMetrics.get(teamId)} year={year} />
            <TeamInjuries snapshot={snapshot} teamId={teamId} year={year} injuryProfiles={injuryProfiles} />
            {(!recruitingFocus && !postseason || postseason?.remaining.length > 0) && <TeamUpcoming games={postseason?.remaining ?? upcoming.slice(1)} teamId={teamId} data={data} year={year} />}
          </div>}
        </article>
      );
    })}
  </section>;
}
