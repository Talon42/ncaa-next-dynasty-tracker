import { Link } from "react-router-dom";
import GameTiming from "../../components/football/GameTiming";
import MatchupTeamLink from "../../components/football/MatchupTeamLink";
import { positionLabel } from "../../domain/players/playerStatsUtils";

const nameOf = (data, id) => data.names.get(id) || `Team ${id}`;
const number = (value) => value.toLocaleString("en-US");

function TeamLogo({ data, id }) {
  const url = data.logos.get(id);
  return url ? <img src={url} alt="" onError={(event) => { event.currentTarget.hidden = true; }} /> : null;
}

function GameHeader({ title, game, year }) {
  return <div className="dynastyHomeGameTitle">
    <h4>{title}</h4>
    {game && <Link className="dynastyHomeGameWeek" to={`/schedule?season=${year}&week=${game.week}`}>Week {game.week}</Link>}
  </div>;
}

function GameMatchup({ game, teamId, data, year, final = false }) {
  if (!game) return <p className="kicker">{final ? "No completed game yet." : "No upcoming matchup on the schedule."}</p>;
  const sides = [["away", String(game.awayTgid)], ["home", String(game.homeTgid)]];
  const home = String(game.homeTgid) === teamId;
  const ours = Number(home ? game.homeScore : game.awayScore);
  const theirs = Number(home ? game.awayScore : game.homeScore);
  const outcome = ours > theirs ? "Win" : ours < theirs ? "Loss" : "Tie";
  const winner = Number(game.awayScore) > Number(game.homeScore) ? "away" :
    Number(game.homeScore) > Number(game.awayScore) ? "home" : null;
  return <div>
    <ul className="dynastyHomeGameTeams" aria-label={final ? "Final score" : "Matchup"}>
      {sides.map(([side, id]) =>
        <li key={id} data-user-team={id === teamId}>
          <MatchupTeamLink tgid={id} name={nameOf(data, id)} seasonYear={year} className="dynastyHomeGameTeam">
            <TeamLogo data={data} id={id} /><span>{nameOf(data, id)}</span>
          </MatchupTeamLink>
          {final ? <strong className="dynastyHomeTeamFinalScore">{game[`${side}Score`]}
            {winner === side && <span className="winnerCaret" aria-hidden="true" />}
          </strong> : <span className="kicker">{side === "away" ? "Away" : "Home"}</span>}
        </li>
      )}
    </ul>
    <div className="dynastyHomeGameStatus">
      {final && <><span className="dynastyHomeGameOutcome" data-outcome={outcome}>{outcome}</span><span>Final</span></>}
      {!final && game.bowlName && <span>{game.bowlName}</span>}
      <GameTiming kickoffMinutes={game.kickoffMinutes} />
    </div>
  </div>;
}

function PlayersToWatch({ data, teamId, opponent, year }) {
  const stats = data.stats;
  return <section className="dynastyHomeWatch" aria-label="Players to watch">
    <div className="dynastyHomeWatchHeading"><h5>Players to watch</h5><span className="kicker">OVR · Season stats</span></div>
    <div className="dynastyHomeWatchTeams">
      {[teamId, opponent].map((id) => {
        const players = stats?.matchupPlayers.get(id) ?? [];
        return <div key={id}>
          <h6><TeamLogo data={data} id={id} />{nameOf(data, id)}</h6>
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
    </div>
  </section>;
}

export default function TeamGamePreview({ last, next, teamId, data, year }) {
  const opponent = next ? String(String(next.homeTgid) === teamId ? next.awayTgid : next.homeTgid) : null;
  return <div className="dynastyHomeGamePreview">
    <section className="dynastyHomeGameTile" aria-label="Last game">
      <GameHeader title="Last game" game={last} year={year} />
      <GameMatchup game={last} teamId={teamId} data={data} year={year} final />
    </section>
    <section className="dynastyHomeGameTile" aria-label="Next game preview">
      <GameHeader title="Next game preview" game={next} year={year} />
      <div className={next ? "dynastyHomeNextBody" : undefined}>
        <GameMatchup game={next} teamId={teamId} data={data} year={year} />
        {next && <PlayersToWatch data={data} teamId={teamId} opponent={opponent} year={year} />}
      </div>
    </section>
  </div>;
}
