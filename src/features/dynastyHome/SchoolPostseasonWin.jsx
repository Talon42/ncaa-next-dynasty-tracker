import { useEffect, useState } from "react";
import MatchupCard from "../../components/football/MatchupCard";
import { TrophyGlyph } from "../../components/football/HonorGlyphs.jsx";
import { gameFinalRecords } from "../../domain/games/gameFinalRecords";
import { getSpecialGameLabel } from "../../domain/games/namedRivalries";
import { createPostseasonLogoResolver, getCfpRound } from "../../domain/games/postseasonMeta";
import { loadPostseasonLogoMap } from "../../services/logoService";

export default function SchoolPostseasonWin({ game, teamId, year, data }) {
  const [logos, setLogos] = useState(null);
  useEffect(() => {
    let active = true;
    loadPostseasonLogoMap().then((value) => { if (active) setLogos(value); }).catch(() => {});
    return () => { active = false; };
  }, []);

  const away = String(game.awayTgid);
  const home = String(game.homeTgid);
  const event = getSpecialGameLabel(game, data.names);
  const round = getCfpRound(game);
  const championship = round === "National Championship";
  const resolveLogo = createPostseasonLogoResolver(logos ?? new Map());
  const eventLogo = (championship && resolveLogo("Nat Trophy")) || resolveLogo(event) ||
    (round && resolveLogo("CFB Playoff"));
  const records = gameFinalRecords(game, data.games, data.conferences);
  const matchup = {
    ...game,
    awayName: data.names.get(away) || `Team ${away}`, homeName: data.names.get(home) || `Team ${home}`,
    awayLogo: data.logos.get(away), homeLogo: data.logos.get(home),
    awayRank: data.pollRanks.get(away), homeRank: data.pollRanks.get(home),
    awayRecord: records[away], homeRecord: records[home],
    winner: teamId === away ? "away" : "home",
  };
  return <section className="dynastyHomeTeamPane schoolPostseasonWin" aria-label="Postseason win">
    <div className="schoolPostseasonWinIdentity">
      <TrophyGlyph className="schoolPostseasonWinTrophy" />
      <div>
        <p className="dynastyHomeKicker">{championship ? "National champion" : round ? "Playoff win" : "Bowl win"}</p>
        <h4>{event}</h4>
      </div>
      {eventLogo && <img key={eventLogo} className="schoolPostseasonWinLogo" src={eventLogo} alt="" referrerPolicy="no-referrer"
        onError={(event) => { event.currentTarget.hidden = true; }} />}
    </div>
    <MatchupCard matchup={matchup} compact seasonYear={year} />
  </section>;
}
