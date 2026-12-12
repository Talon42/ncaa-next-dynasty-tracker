import { useEffect, useState } from "react";
import CardActionLink from "../../components/CardActionLink";
import ProfileLink from "../../components/football/ProfileLink";
import DashboardPlayerLink from "./DashboardPlayerLink";
import TeamGamePreview from "./TeamGamePreview";
import SchoolSchedule from "./SchoolSchedule";
import SchoolGameResult from "./SchoolGameResult.jsx";
import SchoolOpponentScout from "./SchoolOpponentScout.jsx";
import { ImpactPlayerGlyph } from "../../components/football/HonorGlyphs.jsx";
import SchoolAwards from "./SchoolAwards.jsx";
import SchoolCommitments, { useSchoolCommitments } from "./SchoolCommitments.jsx";
import { schoolCommitmentSource } from "./schoolCommitmentData.js";
import SchoolSpotlight from "./SchoolSpotlight";
import SchoolRecruitingFocus, { useSchoolRecruiting } from "./SchoolRecruitingFocus";
import { latestSchoolPostseasonWin, schoolDashboardPhase, schoolPostseasonGames, schoolRecruitingReplacesUpcoming, schoolScheduleGames } from "./schoolDashboardPhase";
import SchoolSummary from "../../components/football/SchoolSummary";
import { injuryDurationLabel } from "../../domain/players/injuryDuration";
import { playerRosterLine } from "../../domain/players/playerStatsUtils";
import { pickTeamPrimaryColor, pickTeamRatingAccentColor, readableTeamPrimaryColor } from "../../services/teamColorService";
import { summarizeTeamRecord } from "../../domain/games/gameFinalRecords";
import { playerRankOrdinal } from "./homeStats";

const displayName = (names, id) => names.get(String(id)) || `Team ${id}`;

function TeamLeaders({ leaders = [], names, roster, year }) {
  const leadersWithStats = leaders.filter(({ players }) => players.length);
  return <div className="dynastyHomeTeamPane dynastyHomeTeamPlayerLeaders">
    <h4>Player leaders</h4>
    {leadersWithStats.length ? <ul>{leadersWithStats.map(({ key, title, players: [player] }) => {
      const name = names.get(player.playerUid) || "Unnamed player";
      const metadata = playerRosterLine(roster.get(Number(player.pgid)) ?? {}).join(" · ");
      return <li key={key}>
        <div className="playerIdentityText">
          <span className="playerIdentitySecondary">{title}</span>
          <DashboardPlayerLink playerUid={player.playerUid} year={year} name={name} />
          {metadata && <span className="playerIdentitySecondary">{metadata}</span>}
        </div>
        <div className="dynastyHomePlayerLeaderValue">
          <strong>{player.value.toLocaleString("en-US")}</strong>
          {player.rank != null
            ? <small aria-label={`Rank ${player.rank} among qualified players`}>{playerRankOrdinal(player.rank)}</small>
            : <small title="Does not meet the Player Stats qualification minimum">Not qualified</small>}
        </div>
      </li>;
    })}</ul> : <p className="kicker">No player stats yet.</p>}
  </div>;
}

function ImpactPlayers({ players, names, year }) {
  return <section className="dynastyHomeTeamPane schoolImpactPlayers" aria-label="Impact players">
    <h4>Impact players</h4>
    {players?.length ? <ul>{players.map((player) => <li key={player.playerUid}>
      <div className="playerIdentityText">
        <div className="schoolImpactIdentity">
          <ImpactPlayerGlyph />
          <DashboardPlayerLink playerUid={player.playerUid} year={year} name={names.get(player.playerUid) || "Unnamed player"} />
        </div>
        <span className="playerIdentitySecondary">{playerRosterLine(player).join(" · ")}</span>
      </div>
      {Number.isInteger(player.povr) && <div className="dynastyHomePlayerLeaderValue"><strong aria-label={`${player.povr} overall`}>{player.povr}</strong><small>OVR</small></div>}
    </li>)}</ul> : <p className="kicker">{players ? "No impact players designated in this save." : "No impact player data saved for this season."}</p>}
  </section>;
}

function TeamStatSummary({ metrics = [], year }) {
  return <div className="dynastyHomeTeamPane">
    <h4>Team stats</h4>
    {metrics.length ? <ul>{metrics.map(({ key, label, value, rank }) =>
      <li key={key}>
        <span>{label}</span>
        <div className="dynastyHomeTeamStatValue"><strong title={`${label} per game`}>{value.toFixed(1)}</strong>
          {rank != null && <span aria-label={`FBS rank ${rank}`} title={`FBS rank ${rank}`}>{playerRankOrdinal(rank)}</span>}
        </div>
      </li>
    )}</ul> : <p className="kicker">No completed games yet.</p>}
    {metrics.length > 0 && <CardActionLink to={`/team-stats?season=${year}`}>All team stats</CardActionLink>}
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

export default function TeamOverview({ teams, data, year, editionWeek, isPreseason, snapshot, injuryProfiles, compact = false,
  savePhase, saveLabel, recruitingWeek, recruitingArchive, currentRecruitingWeek, isCurrent, inSeasonCommitmentArchive, profileTeam = false }) {
  const phase = schoolDashboardPhase({ savePhase, saveLabel, recruitingWeek, week: editionWeek, games: data.games });
  const recruitingFocus = phase === "recruiting" || phase === "offseason";
  const recruiting = useSchoolRecruiting(data.dynastyId, year, recruitingFocus,
    phase === "offseason" || (recruitingWeek === currentRecruitingWeek && Number(recruitingArchive?.week) === recruitingWeek), compact);
  const commitmentSource = compact ? null : schoolCommitmentSource({ recruitingWeek, isCurrent: isCurrent || profileTeam,
    savePhase, offseason: recruitingArchive });
  const showTransfers = !isPreseason && (recruitingWeek != null || commitmentSource === "offseason");
  const commitmentBoard = useSchoolCommitments(data, year, commitmentSource, recruitingArchive);
  const teamName = teams.length === 1 ? data.names.get(teams[0].teamId) : null;
  const [theme, setTheme] = useState(null);
  useEffect(() => {
    let active = true;
    if (teamName) Promise.all([pickTeamPrimaryColor(teamName), !compact && pickTeamRatingAccentColor(teamName)]).then(
      ([color, accent]) => active && setTheme({ teamName, color, accent }),
      () => {},
    );
    return () => { active = false; };
  }, [teamName, compact]);
  const palette = theme?.teamName === teamName ? theme : null;
  const style = {
    "--dynasty-home-team-color": palette?.color ?? undefined,
    "--school-spotlight-accent": palette?.accent || undefined,
    "--school-mascot-color": readableTeamPrimaryColor(palette?.color) || undefined,
  };

  return <section className={`dynastyHomeTeam${compact ? " dynastyHomeTeamCompact" : " mySchoolDashboard"}`} aria-labelledby={compact ? "dynasty-home-team" : undefined} aria-label={compact ? undefined : profileTeam ? "Team dashboard" : "My School dashboard"}
    style={style}>
    {compact && <div className="mySchoolSectionHeading">
      <h2 className="dynastyHomeKicker" id="dynasty-home-team">{teams.length > 1 ? "Your dynasty teams" : "Your dynasty team"}</h2>
      {!!teams.length && <CardActionLink to="/my-school">My School</CardActionLink>}
    </div>}
    {!teams.length && <p className="kicker">No user-controlled team found this season.</p>}
    {teams.map(({ teamId, current, last, upcoming, record }) => {
      const postseason = phase === "postseason" ? schoolPostseasonGames(data.games, teamId, editionWeek) : null;
      const note = !recruitingFocus && !postseason && (isPreseason || !current.length)
        ? isPreseason ? "Preseason" : "No game this week" : null;
      const team = data.teams.find((row) => String(row.tgid) === teamId);
      const coach = profileTeam ? data.schoolCoaches.get(teamId) : data.controlledCoaches.get(teamId);
      const lastGame = postseason ? postseason.last : last;
      const nextGame = postseason ? postseason.next : upcoming[0];
      const lastLabel = postseason ? "Postseason result" : "Last game";
      const nextLabel = postseason ? "Next postseason game" : "Next game preview";
      const showNextWeek = postseason ? nextGame?.week !== editionWeek : !current.length;
      const gamePreview = (last, next, props) => <TeamGamePreview last={last} next={next} teamId={teamId} data={data}
        year={year} editionWeek={editionWeek} compact={compact} lastLabel={lastLabel} nextLabel={nextLabel}
        showNextWeek={showNextWeek} {...props} />;
      const recruitingPanel = recruitingFocus && <SchoolRecruitingFocus teamId={teamId} year={year} week={recruitingWeek}
        archive={recruitingArchive} data={data} recruiting={recruiting} compact={compact} />;
      const commitments = !compact && <SchoolCommitments key={`${year}:${editionWeek}:${recruitingWeek ?? ""}`}
        board={commitmentBoard} source={commitmentSource} year={year} teamId={teamId} data={data} showTransfers={showTransfers}
        weeks={recruitingWeek == null ? inSeasonCommitmentArchive?.weeks : recruitingArchive?.commitmentWeeks}
        through={recruitingWeek == null ? editionWeek : recruitingWeek - 1} />;
      const postseasonPanel = (preview) => <section className="schoolPostseasonFocus" aria-label="Postseason path">
        <div className="schoolPhaseHeading">
          <h4>Postseason path</h4>
          {!compact && <CardActionLink to={`/postseason?season=${year}&tab=bowls`}>Postseason</CardActionLink>}
        </div>
        {preview || <p className="kicker">No postseason matchup was assigned for this school.</p>}
      </section>;
      const postseasonWin = compact ? null : latestSchoolPostseasonWin(data.games, teamId, editionWeek, isPreseason);
      const schedule = compact ? [] : schoolScheduleGames(data.games, teamId, editionWeek, isPreseason);
      const { conference, conferenceRecord } = compact ? {} : summarizeTeamRecord(
        schedule.filter(({ finished }) => finished).map(({ game }) => game), teamId, data.conferences);
      const upcomingMatchup = !recruitingFocus && (postseason ? postseason.next : upcoming[0]);
      const recruitingInGameRow = schoolRecruitingReplacesUpcoming({ phase, nextGame: upcomingMatchup, isPreseason });
      const previousWasPostseasonWin = Boolean(postseasonWin && postseasonWin === last);
      return (
        <article className="dynastyHomeTeamRow" key={teamId}>
          {compact ? <>
            <div className="dynastyHomeTeamIntro">
              <div className="dynastyHomeIdentity">
                {data.logos.get(teamId) && <img src={data.logos.get(teamId)} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />}
                <h3><ProfileLink to={`/team/${teamId}?season=${year}`}>{displayName(data.names, teamId)}</ProfileLink></h3>
                <span className="dynastyHomeRecord" aria-label={`Record ${record}`}>{record}</span>
              </div>
              {note && <span className="kicker">{note}</span>}
            </div>
            {recruitingFocus ? recruitingPanel : postseason ? postseasonPanel(
              (lastGame || nextGame) && gamePreview(lastGame, nextGame, { showEmpty: false }))
              : gamePreview(lastGame, nextGame)}
          </> : <>
            <SchoolSpotlight key={`${year}:${editionWeek}:${recruitingWeek ?? ""}`}
              teamId={teamId} school={team?.tdna || displayName(data.names, teamId)} mascot={team?.tdna && team.tmna?.trim()}
              logo={data.logos.get(teamId)} year={year} record={record} conference={conference}
              conferenceRecord={conferenceRecord} note={note} coach={coach}
              linkSchool={!profileTeam} rank={profileTeam ? data.pollRanks.get(teamId) : null}>
              <SchoolSummary team={team} coach={coach}
                schoolName={team?.tdna || displayName(data.names, teamId)} spotlight />
            </SchoolSpotlight>
            <div className="schoolGameRow">
              <SchoolSchedule schedule={schedule} teamId={teamId} data={data} year={year} record={record} showTeamPage={!profileTeam} />
              <SchoolGameResult game={last} year={year} data={data} celebrate={previousWasPostseasonWin} />
              {recruitingInGameRow ? commitments :
                <SchoolOpponentScout game={upcomingMatchup} teamId={teamId} data={data} year={year} editionWeek={editionWeek} />}
            </div>
            <div className="schoolSpotlightDetails">
              <TeamStatSummary metrics={data.teamMetrics.get(teamId)} year={year} />
              <TeamLeaders leaders={data.stats?.teamLeaders.get(teamId)} names={data.stats?.names} roster={data.stats?.players} year={year} />
              <ImpactPlayers players={data.stats?.impactPlayers.get(teamId)} names={data.stats?.names} year={year} />
              <SchoolAwards recipients={data.stats?.schoolAwards.get(teamId)} names={data.stats?.names} year={year} />
              <TeamInjuries snapshot={snapshot} teamId={teamId} year={year} injuryProfiles={injuryProfiles} />
              {recruitingInGameRow ? recruitingPanel : commitments}
              {postseasonWin && !previousWasPostseasonWin && <SchoolGameResult game={postseasonWin} year={year} data={data} celebrate previous={false} />}
            </div>
          </>}
        </article>
      );
    })}
  </section>;
}
