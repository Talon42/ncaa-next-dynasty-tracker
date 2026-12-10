import { Link } from "react-router-dom";
import MatchupTeamLink from "../../components/football/MatchupTeamLink";
import { positionLabel } from "../../domain/players/playerStatsUtils";

const nameOf = (data, id) => data.names.get(id) || `Team ${id}`;
const number = (value) => value.toLocaleString("en-US");

function TeamLogo({ data, id }) {
  const url = data.logos.get(id);
  return url ? <img src={url} alt="" onError={(event) => { event.currentTarget.hidden = true; }} /> : null;
}

function GameCard({ title, game, teamId, data, year, final = false }) {
  const sides = game ? [["away", String(game.awayTgid)], ["home", String(game.homeTgid)]] : [];
  const home = game && String(game.homeTgid) === teamId;
  const ours = final && game ? Number(home ? game.homeScore : game.awayScore) : null;
  const theirs = final && game ? Number(home ? game.awayScore : game.homeScore) : null;
  const outcome = ours == null ? null : ours > theirs ? "Win" : ours < theirs ? "Loss" : "Tie";
  return <section className="dynastyHomeGameTile" aria-label={title}>
    <div className="dynastyHomeGameTitle"><h4>{title}</h4>
      {game && <Link className="dynastyHomeGameWeek" to={`/schedule?season=${year}&week=${game.week}`}>Week {game.week}</Link>}
    </div>
    {game ? <>
      <ul className="dynastyHomeGameTeams" aria-label={final ? "Final score" : "Matchup"}>
        {sides.map(([side, id]) => {
          const score = game[`${side}Score`];
          return <li key={id} data-user-team={id === teamId}>
            <MatchupTeamLink tgid={id} name={nameOf(data, id)} seasonYear={year} className="dynastyHomeGameTeam">
              <TeamLogo data={data} id={id} /><span>{nameOf(data, id)}</span>
            </MatchupTeamLink>
            {final ? <strong>{score}</strong> : <span className="kicker">{side === "away" ? "Away" : "Home"}</span>}
          </li>;
        })}
      </ul>
      <div className="dynastyHomeGameStatus">
        {outcome ? <><span className="dynastyHomeGameOutcome" data-outcome={outcome}>{outcome}</span><span>Final</span></>
          : <span>{game.bowlName || (home ? "Home game" : "Road game")}</span>}
      </div>
    </> : <p className="kicker">{final ? "No completed game yet." : "No upcoming matchup on the schedule."}</p>}
  </section>;
}

function PlayersToWatch({ data, teamId, opponent, year }) {
  const stats = data.stats;
  return <section className="dynastyHomeGameTile dynastyHomeWatch" aria-label="Players to watch">
    <div className="dynastyHomeGameTitle"><h4>Players to watch</h4>
      {opponent && <span className="kicker">OVR · Season stats</span>}
    </div>
    {!opponent ? <p className="kicker">A player comparison appears when the next matchup is set.</p> :
      <div className="dynastyHomeWatchTeams">
        {[teamId, opponent].map((id) => {
          const players = stats?.matchupPlayers.get(id) ?? [];
          return <div key={id}>
            <h5><TeamLogo data={data} id={id} />{nameOf(data, id)}</h5>
            {players.length ? <ul>{players.map(({ playerUid, position, overall, stat, unit }) =>
              <li key={playerUid}>
                <div><Link to={`/player/${playerUid}?season=${year}`}>{stats.names.get(playerUid) || "Unnamed player"}</Link>
                  <small>{[unit === "offense" ? "Offense" : "Defense", positionLabel(position), stat && `${number(stat.value)} ${stat.label.toLowerCase()}`].filter(Boolean).join(" · ")}</small>
                </div>
                <strong aria-label={`${overall} overall`}>{overall}</strong>
              </li>
            )}</ul> : <p className="kicker">No player ratings available.</p>}
          </div>;
        })}
      </div>}
  </section>;
}

export default function TeamGamePreview({ last, next, teamId, data, year }) {
  const opponent = next ? String(String(next.homeTgid) === teamId ? next.awayTgid : next.homeTgid) : null;
  return <div className="dynastyHomeGamePreview">
    <GameCard title="Last game" game={last} teamId={teamId} data={data} year={year} final />
    <GameCard title="Upcoming game" game={next} teamId={teamId} data={data} year={year} />
    <PlayersToWatch data={data} teamId={teamId} opponent={opponent} year={year} />
  </div>;
}
