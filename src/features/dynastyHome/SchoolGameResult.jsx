import { useEffect, useState } from "react";
import { GameBoxScoreBody } from "../gameBoxScore/GameBoxScore";
import MatchupCard from "../../components/football/MatchupCard";
import { gameFinalRecords } from "../../domain/games/gameFinalRecords";
import { getSpecialGameLabel } from "../../domain/games/namedRivalries";
import { createPostseasonLogoResolver, getCfpRound } from "../../domain/games/postseasonMeta";
import { loadPostseasonLogoMap } from "../../services/logoService";

export default function SchoolGameResult({ game, year, data, celebrate = false, previous = true }) {
  const round = getCfpRound(game ?? undefined);
  const showEvent = Boolean(round || /\bbowl\b/i.test(game?.bowlName ?? ""));
  const [logos, setLogos] = useState(null);
  useEffect(() => {
    if (!showEvent) return;
    let active = true;
    loadPostseasonLogoMap().then((value) => { if (active) setLogos(value); }).catch(() => {});
    return () => { active = false; };
  }, [showEvent]);

  if (!game) return <section className="dynastyHomeTeamPane schoolGameResult" aria-label="Previous game">
    <h4>Previous game</h4><p className="kicker">No completed game yet.</p>
  </section>;

  const away = String(game.awayTgid);
  const home = String(game.homeTgid);
  const event = getSpecialGameLabel(game, data.names);
  const resolveLogo = createPostseasonLogoResolver(logos ?? new Map());
  const eventLogo = showEvent && (resolveLogo(event) || (round && resolveLogo("CFB Playoff")));
  const records = gameFinalRecords(game, data.games, data.conferences);
  const matchup = {
    ...game,
    awayName: data.names.get(away) || `Team ${away}`, homeName: data.names.get(home) || `Team ${home}`,
    awayLogo: data.logos.get(away), homeLogo: data.logos.get(home),
    awayRank: data.pollRanks.get(away), homeRank: data.pollRanks.get(home),
    awayRecord: records[away], homeRecord: records[home],
    winner: Number(game.awayScore) > Number(game.homeScore) ? "away" : Number(game.homeScore) > Number(game.awayScore) ? "home" : null,
    eventLabel: showEvent ? undefined : event,
  };
  return <section className={`dynastyHomeTeamPane schoolGameResult${celebrate ? " schoolPostseasonWin" : ""}`}
    aria-label={previous ? "Previous game" : "Postseason win"}>
    {previous && <h4>Previous game</h4>}
    {showEvent && <div className="schoolPostseasonEvent">
      {eventLogo && <img key={eventLogo} className="schoolPostseasonEventLogo" src={eventLogo} alt="" referrerPolicy="no-referrer"
        onError={(event) => { event.currentTarget.hidden = true; }} />}
      <h4>{event}</h4>
    </div>}
    {previous ? <GameBoxScoreBody game={game} teams={data.names} records={records} logos={data.logos}
      ranks={data.pollRanks} event={matchup.eventLabel} embeddedSeason={year} /> :
      <MatchupCard matchup={matchup} compact seasonYear={year} />}
  </section>;
}
