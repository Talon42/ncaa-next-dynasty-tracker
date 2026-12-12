import CardActionLink from "../../components/CardActionLink";
import ProfileLink from "../../components/football/ProfileLink";
import { GameBoxScoreButton } from "../gameBoxScore/GameBoxScore";
import { formatKickoffTime } from "../../domain/games/kickoffTime";
import { getSpecialGameLabel } from "../../domain/games/namedRivalries";
import { getCfpRound } from "../../domain/games/postseasonMeta";
import { schoolScheduleWithByes } from "./schoolDashboardPhase.js";

function ScheduleWeek({ week, postseason }) {
  return <span className="schoolScheduleWeek" title={postseason ? undefined : `Week ${week}`}>
    {postseason || String(week).padStart(2, "0")}
  </span>;
}

export default function SchoolSchedule({ schedule, teamId, data, year, record, showTeamPage = true }) {
  const name = (id) => data.names.get(String(id)) || `Team ${id}`;
  const rows = schoolScheduleWithByes(schedule, data.games);
  return (
    <section className="dynastyHomeTeamPane schoolSchedule" aria-label="Team schedule">
      <div className="schoolPhaseHeading">
        <h4>Team schedule</h4>
        {showTeamPage && <CardActionLink to={`/team/${teamId}?season=${year}`}>Team Page</CardActionLink>}
      </div>
      <div className="schoolScheduleSeason">
        <span className="dynastyHomeKicker">{year} season</span><strong>{record.replaceAll("-", "–")}</strong>
      </div>
      {rows.length ? <ol className="schoolScheduleList">
        {rows.map(({ game, finished, byeWeek }) => {
          if (byeWeek != null) return <li key={`bye:${byeWeek}`} className="schoolScheduleBye">
            <ScheduleWeek week={byeWeek} /><span>Bye</span>
          </li>;
          const home = String(game.homeTgid) === teamId;
          const opponent = String(home ? game.awayTgid : game.homeTgid);
          const event = getSpecialGameLabel(game, data.names);
          const postseason = getCfpRound(game) ? "CFP" : /\bbowl\b/i.test(game.bowlName ?? "") ? "Bowl" : /championship/i.test(game.bowlName ?? "") ? "Champ" : null;
          const ours = home ? game.homeScore : game.awayScore;
          const theirs = home ? game.awayScore : game.homeScore;
          const result = Number(ours) > Number(theirs) ? "win" : Number(ours) < Number(theirs) ? "loss" : "tie";
          const kickoff = formatKickoffTime(game.kickoffMinutes);
          const logo = data.logos.get(opponent);
          return <li key={`${game.week}:${game.sgnm}:${game.homeTgid}:${game.awayTgid}`} data-school-postseason={postseason || undefined}>
            <ScheduleWeek week={game.week} postseason={postseason} />
            <span className="schoolScheduleVenue">{home ? "vs" : "at"}</span>
            <div className="schoolScheduleOpponent">
              {logo && <img src={logo} alt="" loading="lazy" onError={(e) => { e.currentTarget.hidden = true; }} />}
              <div>
                <ProfileLink className="playerIdentityPrimary" to={`/team/${opponent}?season=${year}`}>{name(opponent)}</ProfileLink>
                {event && <small>{event}</small>}
              </div>
            </div>
            {finished ? <GameBoxScoreButton seasonYear={year} game={{ ...game, homeName: name(game.homeTgid), awayName: name(game.awayTgid) }}>
              <strong data-school-result={result}>{result[0].toUpperCase()} {ours}–{theirs}</strong>
            </GameBoxScoreButton> : kickoff ?
              <time dateTime={kickoff.dateTime}>{kickoff.label}</time> : <small>Scheduled</small>}
          </li>;
        })}
      </ol> : <p className="kicker">No games on the schedule for this school.</p>}
    </section>
  );
}
