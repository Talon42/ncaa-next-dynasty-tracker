import ProfileLink from "../../components/football/ProfileLink";
import DashboardPlayerLink from "./DashboardPlayerLink";
import DynastyScoreIdentity from "../../components/football/DynastyScoreIdentity";
import { GameBoxScoreButton } from "../gameBoxScore/GameBoxScore";
import GameTiming from "../../components/football/GameTiming";
import MatchupTeamLink from "../../components/football/MatchupTeamLink";
import { getSpecialGameLabel } from "../../domain/games/namedRivalries";
import { gameFinalRecords, gamePreviewRecords } from "../../domain/games/gameFinalRecords";
import { playerRosterLine } from "../../domain/players/playerStatsUtils";

const nameOf = (data, id) => data.names.get(id) || `Team ${id}`;
const number = (value) => value.toLocaleString("en-US");

function TeamLogo({ data, id }) {
  const url = data.logos.get(id);
  return url ? <img src={url} alt="" onError={(event) => { event.currentTarget.hidden = true; }} /> : null;
}

function GameClock({ game, showWeek }) {
  return <div className="dynastyHomeGameStatus">
    {showWeek && <span>Week {game.week} ·</span>}
    <GameTiming kickoffMinutes={game.kickoffMinutes} />
  </div>;
}

function GameHeader({ title, game, names, compact, showWeek }) {
  const label = getSpecialGameLabel(game, names);
  return <div className="dynastyHomeGameTitle">
    <h4>{title}</h4>
    {label && <span className="dynastyHomeGameEvent">{label}</span>}
    {compact && game && <GameClock game={game} showWeek={showWeek} />}
  </div>;
}

function GameMatchup({ game, teamId, data, year, editionWeek, final = false, showWeek = false, compact = false }) {
  if (!game) return <p className="kicker">{final ? "No completed game yet." : "No upcoming matchup on the schedule."}</p>;
  const records = final ? gameFinalRecords(game, data.games, data.conferences) :
    gamePreviewRecords(game, data.games, data.conferences, editionWeek);
  const sides = [["away", String(game.awayTgid)], ["home", String(game.homeTgid)]];
  const winner = Number(game.awayScore) > Number(game.homeScore) ? "away" :
    Number(game.homeScore) > Number(game.awayScore) ? "home" : null;
  return <div>
    <ul className="dynastyHomeGameTeams" aria-label={final ? "Final score" : "Matchup"} data-final={final || undefined}>
      {sides.map(([side, id]) =>
        <li key={id} data-user-team={id === teamId}>
          <MatchupTeamLink tgid={id} name={nameOf(data, id)} seasonYear={year} className="dynastyHomeGameTeam">
            <TeamLogo data={data} id={id} />
            <DynastyScoreIdentity name={nameOf(data, id)} rank={data.pollRanks.get(id)} record={records[id]}
              recordTitle={final ? undefined : "Record entering this matchup in the selected edition"} />
          </MatchupTeamLink>
          {final ? <strong className="dynastyHomeTeamFinalScore">{game[`${side}Score`]}
            {winner === side && <span className="winnerCaret" aria-hidden="true" />}
          </strong> : <span className="kicker">{side === "away" ? "Away" : "Home"}</span>}
        </li>
      )}
    </ul>
    {!compact && <GameClock game={game} showWeek={showWeek} />}
  </div>;
}

function PlayersToWatch({ data, teamId, opponent, year }) {
  const stats = data.stats;
  return <section className="dynastyHomeWatch" aria-label="Players to watch">
    <h5>Players to watch</h5>
    <div className="dynastyHomeWatchTeams">
      {[teamId, opponent].map((id) => {
        const players = stats?.matchupPlayers.get(id) ?? [];
        return <div key={id}>
          <h6><TeamLogo data={data} id={id} /><ProfileLink className="playerIdentityPrimary" title={nameOf(data, id)} to={`/team/${id}?season=${year}`}>{nameOf(data, id)}</ProfileLink></h6>
          {players.length ? <ul>{players.map(({ playerUid, overall, stat, unit, ...roster }) => {
            const player = stats.names.get(playerUid) || "Unnamed player";
            const details = [...playerRosterLine(roster), stat && `${number(stat.value)} ${stat.label.toLowerCase()}`].filter(Boolean).join(" · ");
            return <li key={playerUid} data-unit={unit}>
              <div className="playerIdentityText">
                <DashboardPlayerLink playerUid={playerUid} name={player} year={year} />
                <small className="playerIdentitySecondary" title={stat ? `Season totals: ${details}` : details}>{details}</small>
              </div>
              <strong aria-label={`${overall} overall`}>{overall}</strong>
            </li>;
          })}</ul> : <p className="kicker">No player ratings available.</p>}
        </div>;
      })}
    </div>
  </section>;
}

export default function TeamGamePreview({ last, next, teamId, data, year, editionWeek, compact = false, spotlight = false, showNextWeek = false, showEmpty = true, lastLabel = "Last game", nextLabel = "Next game preview" }) {
  const opponent = next ? String(String(next.homeTgid) === teamId ? next.awayTgid : next.homeTgid) : null;
  return <div className={`dynastyHomeGamePreview${!showEmpty && (!last || !next) ? " dynastyHomeGamePreviewSingle" : ""}`} data-result-only={!showEmpty && last && !next ? "" : undefined}>
    {(last || showEmpty) && <section className="dynastyHomeGameTile" aria-label={lastLabel}>
      {last && <GameBoxScoreButton seasonYear={year} game={{ ...last, awayName: nameOf(data, String(last.awayTgid)),
        homeName: nameOf(data, String(last.homeTgid)) }} />}
      <GameHeader title={lastLabel} game={last} names={data.names} compact={compact} />
      <GameMatchup game={last} teamId={teamId} data={data} year={year} final compact={compact} />
    </section>}
    {(next || showEmpty) && <section className="dynastyHomeGameTile" aria-label={nextLabel}>
      <GameHeader title={nextLabel} game={next} names={data.names} compact={compact} showWeek={showNextWeek} />
      <div className={next && !compact && !spotlight ? "dynastyHomeNextBody" : undefined}>
        <GameMatchup game={next} teamId={teamId} data={data} year={year} editionWeek={editionWeek} showWeek={showNextWeek} compact={compact} />
        {next && !compact && !spotlight && <PlayersToWatch data={data} teamId={teamId} opponent={opponent} year={year} />}
      </div>
    </section>}
  </div>;
}
