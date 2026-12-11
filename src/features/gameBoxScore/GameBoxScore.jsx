import { createContext, useContext, useEffect, useState } from "react";
import ProfilePageModal from "../../components/modals/ProfilePageModal";
import GameTiming from "../../components/football/GameTiming";
import TeamCell from "../../components/football/TeamCell";
import { db } from "../../database/db";
import { gameFinalRecords } from "../../domain/games/gameFinalRecords";
import { hasCompletedMatchup } from "../../domain/games/gameResults";
import { createPostseasonLogoResolver, getCfpRound, isNationalChampionshipBowl } from "../../domain/games/postseasonMeta";
import { getSpecialGameLabel } from "../../domain/games/namedRivalries";
import { loadDynastyGames } from "../../services/dynastyGames";
import { loadPostseasonLogoMap, loadTeamLogos } from "../../services/logoService";

const OpenBoxScore = createContext(null);

export function GameBoxScoreProvider({ dynastyId, routeKey, children }) {
  const [selected, setSelected] = useState(null);
  useEffect(() => { setSelected(null); }, [dynastyId, routeKey]);
  return <OpenBoxScore.Provider value={setSelected}>
    {children}
    {selected && <GameBoxScore selection={selected} dynastyId={dynastyId} onClose={() => setSelected(null)} />}
  </OpenBoxScore.Provider>;
}

export function GameBoxScoreButton({ game, seasonYear = game?.seasonYear }) {
  const open = useContext(OpenBoxScore);
  if (!open || !game || !Number.isInteger(Number(seasonYear)) || seasonYear === "" || seasonYear == null ||
      !Number.isInteger(game.week) || !hasCompletedMatchup(game) ||
      !Number.isFinite(Number(game.awayScore)) || !Number.isFinite(Number(game.homeScore))) return null;
  const name = game.awayName && game.homeName ? `: ${game.awayName} at ${game.homeName}` : "";
  return <button type="button" className="gameBoxScoreHitArea" aria-haspopup="dialog"
    aria-label={`Open box score${name}`} title="View box score"
    onClick={() => open({ game, year: Number(seasonYear) })} />;
}

function detailText(line) {
  if (line.kind === "Passing") return [
    `${line.completions}/${line.attempts} passing`, `${line.yards.toLocaleString("en-US")} pass yds`,
    line.totalTouchdowns > 0 ? `${line.totalTouchdowns} total TD${line.totalTouchdowns === 1 ? "" : "s"}` : null,
  ].filter(Boolean).join(" · ");
  if (line.kind === "Rushing") return `${line.attempts} carries · ${line.yards.toLocaleString("en-US")} rush yds`;
  return `${line.receptions} rec · ${line.yards.toLocaleString("en-US")} rec yds`;
}

function LineScore({ game, teams, records, logos }) {
  const periods = game.boxScore?.periods?.length ? game.boxScore.periods : (game.periods ?? []);
  const winner = Number(game.awayScore) > Number(game.homeScore) ? "away" :
    Number(game.homeScore) > Number(game.awayScore) ? "home" : null;
  return <div className="gameBoxScoreTableWrap">
    <table className="gameBoxScoreTable" aria-label="Line score">
      <thead><tr><th scope="col">Team</th>
        {periods.map(({ period }) => <th scope="col" key={period}>{period <= 4 ? `Q${period}` : period === 5 ? "OT" : `OT${period - 4}`}</th>)}
        <th scope="col">Final</th>
      </tr></thead>
      <tbody>{["away", "home"].map((side) => {
        const id = String(game[side + "Tgid"]);
        return <tr key={id}>
          <th scope="row">
            <TeamCell name={<span className="playerIdentityText">
              <span className="playerIdentityPrimary">{teams.get(id)}</span>
              {records[id] && <small className="playerIdentitySecondary">({records[id]})</small>}
            </span>} logoUrl={logos.get(id)} />
          </th>
          {periods.map((period) => <td key={period.period}>{period[side]}</td>)}
          <td><span className="gameBoxScoreFinal">{game[side + "Score"]}
            {winner === side && <span className="winnerCaret" aria-hidden="true" />}</span></td>
        </tr>;
      })}</tbody>
    </table>
  </div>;
}

function GameBoxScore({ selection, dynastyId, onClose }) {
  const { game: card, year } = selection;
  const [details, setDetails] = useState(null);
  useEffect(() => {
    let active = true;
    Promise.all([
      loadDynastyGames(dynastyId, year),
      db.teamSeasons.where({ dynastyId, seasonYear: year }).toArray(),
      loadTeamLogos(dynastyId).catch(() => []),
      loadPostseasonLogoMap().catch(() => new Map()),
    ]).then(([games, teams, logos, postseasonLogos]) => {
      if (active) setDetails({ games, teams, logos, postseasonLogos });
    }).catch(() => {
      if (active) setDetails({ games: [], teams: [], logos: [], postseasonLogos: new Map() });
    });
    return () => { active = false; };
  }, [dynastyId, year]);

  const archived = details?.games.find((game) => game.week === card.week && String(game.awayTgid) === String(card.awayTgid) &&
    String(game.homeTgid) === String(card.homeTgid) && Number(game.awayScore) === Number(card.awayScore) &&
    Number(game.homeScore) === Number(card.homeScore) && hasCompletedMatchup(game));
  const game = archived ? { ...card, ...archived } : card;
  const away = String(game.awayTgid);
  const home = String(game.homeTgid);
  const schoolNames = new Map((details?.teams ?? []).map((team) => [String(team.tgid), team.tdna || team.tmna]));
  const teams = new Map(schoolNames);
  teams.set(away, card.awayName || teams.get(away) || `Team ${away}`);
  teams.set(home, card.homeName || teams.get(home) || `Team ${home}`);
  const logos = new Map((details?.logos ?? []).map(({ tgid, url }) => [String(tgid), url]));
  if (card.awayLogo) logos.set(away, card.awayLogo);
  if (card.homeLogo) logos.set(home, card.homeLogo);
  const conferences = new Map((details?.teams ?? []).map((team) => [String(team.tgid), String(team.cgid ?? "")]));
  const records = details ? gameFinalRecords(game, details.games, conferences) : {};
  const standouts = game.boxScore?.standouts ?? [];
  const postseasonName = game.bowlName || card.bowlName ||
    (getCfpRound({ bowlName: card.eventLabel, week: game.week }) ? card.eventLabel : "");
  const eventGame = postseasonName ? { ...game, bowlName: postseasonName } : game;
  const event = getSpecialGameLabel(eventGame, schoolNames) || card.eventLabel || getSpecialGameLabel(eventGame, teams);
  const playoffRound = getCfpRound({ bowlName: postseasonName, week: game.week });
  const resolveEventLogo = createPostseasonLogoResolver(details?.postseasonLogos ?? new Map());
  const eventLogo = resolveEventLogo(isNationalChampionshipBowl(postseasonName) ? "National Championship" : postseasonName) ||
    card.bowlLogoUrl || (playoffRound ? resolveEventLogo("CFB Playoff") : "");
  return <ProfilePageModal title="Game box score" size="box-score" closeLabel="Close box score" onClose={onClose}>
    <div className="gameBoxScore">
      <h2 className="profileScreenReaderOnly">{teams.get(away)} at {teams.get(home)}</h2>
      <div className="gameBoxScoreMeta">
        <p className="kicker">{year} · Week {game.week}</p>
        {eventLogo && <img key={eventLogo} className="gameBoxScoreEventLogo" src={eventLogo}
          alt="" title={event || undefined} referrerPolicy="no-referrer"
          onError={(error) => { error.currentTarget.hidden = true; }} />}
      </div>
      <LineScore game={game} teams={teams} records={records} logos={logos} />
      {(event || game.kickoffMinutes != null) && <GameTiming kickoffMinutes={game.kickoffMinutes} eventLabel={event} showKickoffLabel />}
      {!details && <p className="kicker" role="status">Loading archived game details…</p>}
      {!!standouts.length && <section aria-label="Player standouts" className="gameBoxScoreStandouts">
        <h3>Player standouts</h3>
        <div className="gameBoxScoreStandoutGrid">{[away, home].map((id) => {
          const lines = standouts.filter((line) => line.teamId === id);
          return lines.length ? <div key={id}>
            <h4>{logos.get(id) && <img className="teamLogo" src={logos.get(id)} alt="" loading="lazy" referrerPolicy="no-referrer"
              onError={(event) => { event.currentTarget.hidden = true; }} />}{teams.get(id)}</h4>
            <ul>{lines.map((line) => <li key={`${line.sourcePlayerId}:${line.kind}`} className="playerIdentityText">
              <strong className="playerIdentityPrimary">{line.name}</strong>
              <small className="playerIdentitySecondary">{detailText(line)}</small>
            </li>)}</ul>
          </div> : null;
        })}</div>
      </section>}
      {details && !game.boxScore?.periods?.length && !game.periods?.length && !standouts.length &&
        <p className="kicker">Only the final was archived. Refresh the original dynasty save to import any available game details.</p>}
    </div>
  </ProfilePageModal>;
}
