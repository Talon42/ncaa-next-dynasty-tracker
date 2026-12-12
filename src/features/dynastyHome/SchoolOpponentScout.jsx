import DynastyScoreIdentity from "../../components/football/DynastyScoreIdentity";
import GameTiming from "../../components/football/GameTiming";
import ProfileLink from "../../components/football/ProfileLink";
import { ImpactPlayerGlyph } from "../../components/football/HonorGlyphs.jsx";
import { gamePreviewRecords } from "../../domain/games/gameFinalRecords.js";
import { getSpecialGameLabel } from "../../domain/games/namedRivalries.js";
import { playerRosterLine } from "../../domain/players/playerStatsUtils.js";
import DashboardPlayerLink from "./DashboardPlayerLink";
import { schoolScoutingPlayers, schoolScoutingSchemes } from "./schoolScoutingData.js";

export default function SchoolOpponentScout({ game, teamId, data, year, editionWeek }) {
  const id = game && String(String(game.homeTgid) === teamId ? game.awayTgid : game.homeTgid);
  if (!id) return <section className="dynastyHomeTeamPane schoolOpponentScout" aria-label="Upcoming game">
    <h4>Upcoming game</h4><p className="kicker">No upcoming matchup on the schedule.</p>
  </section>;

  const opponent = data.teams.find((team) => String(team.tgid) === id);
  const name = opponent?.tdna || data.names.get(id) || `Team ${id}`;
  const mascot = opponent?.tdna && opponent.tmna?.trim();
  const logo = data.logos.get(id);
  const coach = data.schoolCoaches.get(id);
  const coachName = [coach?.firstName, coach?.lastName].filter(Boolean).join(" ");
  const { offense, defense } = schoolScoutingSchemes(coach);
  const { designated, players } = schoolScoutingPlayers(data.stats?.impactPlayers.get(id), data.stats?.matchupPlayers.get(id));
  const records = gamePreviewRecords(game, data.games, data.conferences, editionWeek);
  const event = getSpecialGameLabel(game, data.names);
  return <section className="dynastyHomeTeamPane schoolOpponentScout" aria-label="Upcoming game">
    <div className="schoolPhaseHeading">
      <h4>Upcoming game</h4>
      <span className="kicker">Scouting report</span>
    </div>
    <ProfileLink className="schoolScoutOpponent" to={`/team/${id}?season=${year}`}>
      {logo && <img src={logo} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />}
      <div className="schoolScoutOpponentIdentity">
        <DynastyScoreIdentity name={name} rank={data.pollRanks.get(id)} />
        {mascot && <span className="schoolScoutMascot playerIdentitySecondary">{mascot}</span>}
        {records[id] && <span className="playerIdentitySecondary" title="Record entering the matchup">{records[id]}</span>}
      </div>
    </ProfileLink>
    <div className="schoolScoutTiming">
      <span>{!game.bowlName && (String(game.homeTgid) === teamId ? "Home · " : "Away · ")}Week {game.week}</span>
      <GameTiming kickoffMinutes={game.kickoffMinutes} eventLabel={event} showKickoffLabel />
    </div>
    {coachName && <div className="schoolScoutCoach">
      <span className="playerIdentitySecondary">Head coach</span>
      {coach.ccid != null ? <ProfileLink to={`/coach/${encodeURIComponent(coach.ccid)}`}>{coachName}</ProfileLink> : <strong>{coachName}</strong>}
    </div>}
    {(offense || defense) && <dl className="schoolScoutSchemes">
      {offense && <div><dt>Offense</dt><dd>{offense}</dd></div>}
      {defense && <div><dt>Defense</dt><dd>{defense}</dd></div>}
    </dl>}
    {players.length > 0 && <div className="schoolScoutPlayers">
      <h5>{designated ? "Impact players" : "Players to watch"}</h5>
      <ul>{players.map((player) => <li key={player.playerUid}>
        <div className="playerIdentityText">
          <div className="schoolImpactIdentity">
            {designated && <ImpactPlayerGlyph />}
            <DashboardPlayerLink playerUid={player.playerUid} year={year}
              name={data.stats.names.get(player.playerUid) || "Unnamed player"} />
          </div>
          <span className="playerIdentitySecondary">{playerRosterLine(player).join(" · ")}</span>
          {player.stats.length > 0 && <span className="playerIdentitySecondary">{player.stats.map(({ value, label }) =>
            `${value.toLocaleString("en-US")} ${label.toLowerCase()}`).join(" · ")}</span>}
        </div>
        {player.overall != null && <div className="dynastyHomePlayerLeaderValue">
          <strong aria-label={`${player.overall} overall`}>{player.overall}</strong><small>OVR</small>
        </div>}
      </li>)}</ul>
    </div>}
  </section>;
}
