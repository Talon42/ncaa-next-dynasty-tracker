import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import ProfileLink, { useDetailNavigation } from "../../components/football/ProfileLink";
import { DynastyTeamRank } from "../../components/football/DynastyScoreIdentity";
import GameTiming from "../../components/football/GameTiming";
import TeamCell from "../../components/football/TeamCell";
import { db } from "../../database/db";
import { gameFinalRecords } from "../../domain/games/gameFinalRecords";
import { hasCompletedMatchup } from "../../domain/games/gameResults";
import { createPostseasonLogoResolver, getCfpRound, isNationalChampionshipBowl } from "../../domain/games/postseasonMeta";
import { getSpecialGameLabel } from "../../domain/games/namedRivalries";
import { loadDynastyGames } from "../../services/dynastyGames";
import { loadPostseasonLogoMap, loadTeamLogos } from "../../services/logoService";

export function GameBoxScoreButton({ game, seasonYear = game?.seasonYear, children }) {
  const navigate = useNavigate();
  const navigation = useDetailNavigation({ game });
  const inline = children != null;
  if (!game || !Number.isInteger(Number(seasonYear)) || seasonYear === "" || seasonYear == null ||
      !Number.isInteger(game.week) || !hasCompletedMatchup(game) ||
      !Number.isFinite(Number(game.awayScore)) || !Number.isFinite(Number(game.homeScore))) return children ?? null;
  const name = game.awayName && game.homeName ? `: ${game.awayName} at ${game.homeName}` : "";
  const path = [seasonYear, game.week, game.awayTgid, game.homeTgid].map(encodeURIComponent).join("/");
  return <button type="button" className={inline ? "gameBoxScoreInline" : "gameBoxScoreHitArea"}
    aria-label={inline ? undefined : `Open box score${name}`} title={inline ? "View box score" : undefined}
    onClick={() => navigate(`/game/${path}`, navigation)}>
    {inline && <span className="profileScreenReaderOnly">Open box score{name}: </span>}
    {children}
  </button>;
}

function detailText(line) {
  if (line.kind === "Passing") return [
    `${line.completions}/${line.attempts} passing`, `${line.yards.toLocaleString("en-US")} pass yds`,
    line.totalTouchdowns > 0 ? `${line.totalTouchdowns} total TD${line.totalTouchdowns === 1 ? "" : "s"}` : null,
  ].filter(Boolean).join(" · ");
  if (line.kind === "Rushing") return `${line.attempts} carries · ${line.yards.toLocaleString("en-US")} rush yds`;
  if (line.kind === "Defense") return [
    [line.tackles, "tackles"], [line.tacklesForLoss, "TFL"], [line.sacks, "sacks"],
    [line.interceptions, "INT"], [line.forcedFumbles, "FF"],
  ].filter(([value]) => value > 0).map(([value, label]) => `${value} ${label}`).join(" · ");
  if (line.kind === "Kicking") return `${line.fieldGoalsMade}/${line.fieldGoalAttempts} FG · long ${line.longestFieldGoal} yds`;
  return `${line.receptions} rec · ${line.yards.toLocaleString("en-US")} rec yds`;
}

function LineScore({ game, teams, records, logos, ranks, embeddedSeason }) {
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
        const name = teams.get(id) || `Team ${id}`;
        const rank = ranks?.get(id);
        return <tr key={id}>
          <th scope="row">
            <TeamCell name={<span className="playerIdentityText">
              {embeddedSeason == null ? <span className="playerIdentityPrimary">{name}</span> :
                <span className="gameBoxScoreSchoolName">
                  <DynastyTeamRank rank={rank} title={rank == null ? undefined : `No. ${rank} in the latest saved Coaches Poll`} />
                  <ProfileLink className="playerIdentityPrimary" title={name} to={`/team/${id}?season=${embeddedSeason}`}>{name}</ProfileLink>
                </span>}
              {records[id] && <small className="playerIdentitySecondary"
                title={embeddedSeason == null ? undefined : "Record after this game"}>({records[id]})</small>}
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

// Shared presentation for the detail route/modal and a school card. Callers
// provide the game and its already-loaded season context.
export function GameBoxScoreBody({ game, teams, records, logos, event, eventLogo,
  heading, year, ranks, embeddedSeason, loading = false, missingDetails }) {
  const standouts = game.boxScore?.standouts ?? [];
  const embedded = embeddedSeason != null;
  const StandoutsHeading = embedded ? "h5" : "h3";
  const TeamHeading = embedded ? "h6" : "h4";
  return <div className={`gameBoxScore${embedded ? " gameBoxScore--embedded" : ""}`}>
      {heading}
      {year != null && <div className="gameBoxScoreMeta">
        <p className="kicker">{year} · Week {game.week}</p>
        {eventLogo && <img key={eventLogo} className="gameBoxScoreEventLogo" src={eventLogo}
          alt="" title={event || undefined} referrerPolicy="no-referrer"
          onError={(error) => { error.currentTarget.hidden = true; }} />}
      </div>}
      <LineScore game={game} teams={teams} records={records} logos={logos} ranks={ranks} embeddedSeason={embeddedSeason} />
      {(event || game.kickoffMinutes != null) && <GameTiming kickoffMinutes={game.kickoffMinutes} eventLabel={event} showKickoffLabel />}
      {loading && <p className="kicker" role="status">Loading archived game details…</p>}
      {!!standouts.length && <section aria-label="Player standouts" className="gameBoxScoreStandouts">
        <StandoutsHeading>Player standouts</StandoutsHeading>
        <div className="gameBoxScoreStandoutGrid">{[game.awayTgid, game.homeTgid].map(String).map((id) => {
          const lines = standouts.filter((line) => line.teamId === id);
          return lines.length ? <div key={id}>
            <TeamHeading>{logos.get(id) && <img className="teamLogo" src={logos.get(id)} alt="" loading="lazy" referrerPolicy="no-referrer"
              onError={(event) => { event.currentTarget.hidden = true; }} />}{teams.get(id) || `Team ${id}`}</TeamHeading>
            <ul>{lines.map((line) => <li key={`${line.sourcePlayerId}:${line.kind}`} className="playerIdentityText">
              <strong className="playerIdentityPrimary">{line.name}</strong>
              <small className="playerIdentitySecondary">{detailText(line)}</small>
            </li>)}</ul>
          </div> : null;
        })}</div>
      </section>}
      {missingDetails && <p className="kicker">{missingDetails}</p>}
  </div>;
}

export default function GameBoxScore({ dynastyId, inModal = false }) {
  const { seasonYear, week, awayTgid, homeTgid } = useParams();
  const location = useLocation();
  const card = location.state?.game;
  const year = Number(seasonYear);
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
      if (active) setDetails({ games: [], teams: [], logos: [], postseasonLogos: new Map(), failed: true });
    });
    return () => { active = false; };
  }, [dynastyId, year]);

  const archived = details?.games.find((game) => game.week === Number(week) &&
    String(game.awayTgid) === awayTgid && String(game.homeTgid) === homeTgid && hasCompletedMatchup(game) &&
    (!card || (Number(game.awayScore) === Number(card.awayScore) && Number(game.homeScore) === Number(card.homeScore))));
  const game = archived ? { ...card, ...archived } : card;
  if (!game) return <p className="kicker" role="status">{details?.failed
    ? "Could not load archived game details."
    : details ? "No final score for this matchup is available in the archive." : "Loading archived game details…"}</p>;
  const away = String(game.awayTgid);
  const home = String(game.homeTgid);
  const schoolNames = new Map((details?.teams ?? []).map((team) => [String(team.tgid), team.tdna || team.tmna]));
  const teams = new Map(schoolNames);
  teams.set(away, card?.awayName || teams.get(away) || `Team ${away}`);
  teams.set(home, card?.homeName || teams.get(home) || `Team ${home}`);
  const logos = new Map((details?.logos ?? []).map(({ tgid, url }) => [String(tgid), url]));
  if (card?.awayLogo) logos.set(away, card?.awayLogo);
  if (card?.homeLogo) logos.set(home, card?.homeLogo);
  const conferences = new Map((details?.teams ?? []).map((team) => [String(team.tgid), String(team.cgid ?? "")]));
  const records = details ? gameFinalRecords(game, details.games, conferences) : {};
  const standouts = game.boxScore?.standouts ?? [];
  const hasPeriods = Boolean(game.boxScore?.periods?.length || game.periods?.length);
  const missingDetails = !details ? "" : details.failed ? "Could not load archived game details." :
    !hasPeriods && !standouts.length ? "Only the final score is available in this archive." :
    !hasPeriods ? "Quarter scores are not available in this archive." :
    !standouts.length ? "Player standouts are not available in this archive." : "";
  const postseasonName = game.bowlName || card?.bowlName ||
    (getCfpRound({ bowlName: card?.eventLabel, week: game.week }) ? card?.eventLabel : "");
  const eventGame = postseasonName ? { ...game, bowlName: postseasonName } : game;
  const event = getSpecialGameLabel(eventGame, schoolNames) || card?.eventLabel || getSpecialGameLabel(eventGame, teams);
  const playoffRound = getCfpRound({ bowlName: postseasonName, week: game.week });
  const resolveEventLogo = createPostseasonLogoResolver(details?.postseasonLogos ?? new Map());
  const eventLogo = resolveEventLogo(isNationalChampionshipBowl(postseasonName) ? "National Championship" : postseasonName) ||
    card?.bowlLogoUrl || (playoffRound ? resolveEventLogo("CFB Playoff") : "");
  return <GameBoxScoreBody game={game} teams={teams} records={records} logos={logos} event={event}
    eventLogo={eventLogo} year={year} loading={!details} missingDetails={missingDetails}
    heading={<h2 className={inModal ? "profileScreenReaderOnly" : undefined}>{teams.get(away)} at {teams.get(home)}</h2>} />;
}
