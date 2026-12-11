import ProfileLink from "../../components/football/ProfileLink";
import { GameBoxScoreButton } from "../gameBoxScore/GameBoxScore";
import { formatKickoffTime } from "../../domain/games/kickoffTime";
import { getSpecialGameLabel } from "../../domain/games/namedRivalries";

export default function SchoolSchedule({ schedule, teamId, data, year }) {
  const name = (id) => data.names.get(String(id)) || `Team ${id}`;
  return (
    <section className="dynastyHomeTeamPane schoolSchedule" aria-label="Team schedule">
      <h4>Team schedule</h4>
      {schedule.length ? <ol className="schoolScheduleList">
        {schedule.map(({ game, finished }) => {
          const home = String(game.homeTgid) === teamId;
          const opponent = String(home ? game.awayTgid : game.homeTgid);
          const event = getSpecialGameLabel(game, data.names);
          const ours = home ? game.homeScore : game.awayScore;
          const theirs = home ? game.awayScore : game.homeScore;
          const kickoff = formatKickoffTime(game.kickoffMinutes);
          const logo = data.logos.get(opponent);
          return <li key={`${game.week}:${game.sgnm}:${game.homeTgid}:${game.awayTgid}`}>
            <div className="schoolScheduleOpponent">
              {logo && <img src={logo} alt="" loading="lazy" onError={(e) => { e.currentTarget.hidden = true; }} />}
              <div>
                <span className="dynastyHomeOpponentVenue">{home ? "vs." : "at"} </span>
                <ProfileLink className="playerIdentityPrimary" to={`/team/${opponent}?season=${year}`}>{name(opponent)}</ProfileLink>
                {event && <small>{event}</small>}
              </div>
            </div>
            <span className="schoolScheduleWeek">Week {game.week}</span>
            {finished ? <GameBoxScoreButton seasonYear={year} game={{ ...game, homeName: name(game.homeTgid), awayName: name(game.awayTgid) }}>
              <strong data-school-result={Number(ours) > Number(theirs) ? "win" : undefined}>{ours}–{theirs}</strong>
            </GameBoxScoreButton> : kickoff ?
              <time dateTime={kickoff.dateTime}>{kickoff.label}</time> : <small>Scheduled</small>}
          </li>;
        })}
      </ol> : <p className="kicker">No games on the schedule for this school.</p>}
    </section>
  );
}
