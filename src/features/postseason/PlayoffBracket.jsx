import ProfileLink from "../../components/football/ProfileLink";
import { GameBoxScoreButton } from "../gameBoxScore/GameBoxScore";
import MatchupTeamLink from "../../components/football/MatchupTeamLink";

export default function PlayoffBracket({ playoffCols }) {
  return (
    <div className="postseasonBracket">
      {["CFP - Round 1", "CFP - Quarterfinals", "CFP - Semifinals", "National Championship"].map((round) => (
        <div
          key={round}
          className={[
            "bracketCol",
            round === "National Championship" ? "bracketColFinal" : "",
            round === "CFP - Semifinals" ? "bracketColCenter" : "",
            round === "National Championship" ? "bracketColCenter" : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <h3 className="bracketRoundTitle">{round}</h3>
          <div className="bracketColBody">
            {playoffCols[round].length === 0 ? (
              <div className="bracketCard bracketCardEmpty matchupCard">
                <div className="bracketMeta">
                  <span className="kicker">No game for this round</span>
                </div>
                <div className="bracketMatch bracketMatchEmpty" />
                <div className="bracketMatch bracketMatchEmpty" />
              </div>
            ) : (
              playoffCols[round].map((g, idx) => {
                const hs = g.homeScore;
                const as = g.awayScore;
                const hasScore = hs != null && as != null;
                const homeWins = hasScore && Number(hs) > Number(as);
                const awayWins = hasScore && Number(as) > Number(hs);
                const isFinal = round === "National Championship";

                return (
                  <div
                    key={`${round}-${idx}`}
                    className={`bracketCard matchupCard ${isFinal ? "bracketCardFinal" : ""}`}
                  >
                <GameBoxScoreButton game={g} />
                <div className="bracketMeta matchupMeta">
                  {g.bowlLogoUrl ? (
                    <img src={g.bowlLogoUrl} alt="" loading="lazy" referrerPolicy="no-referrer" />
                  ) : null}
                  <ProfileLink
                    to={`/postseason/bowl?name=${encodeURIComponent(g.bowlName)}`}
                    style={{ color: "inherit", textDecoration: "none" }}
                    title="View bowl results"
                  >
                    <span>{g.bowlName}</span>
                  </ProfileLink>
                </div>

                    <div className="matchupRow">
                      <MatchupTeamLink tgid={g.homeTgid} name={g.homeName} isExhibition={g.isExhibition} className="matchupTeam">
                        <div className="bracketTeam">
                          {g.homeLogo ? <img className="matchupLogo" src={g.homeLogo} alt="" loading="lazy" referrerPolicy="no-referrer" /> : null}
                          <span className="matchupTeamName">{g.homeName}</span>
                          {isFinal && homeWins ? <span className="bracketPill">Champion</span> : null}
                        </div>
                      </MatchupTeamLink>
                      <span className="matchupScore">
                        {g.homeScore ?? "-"}
                        {homeWins ? <span className="winnerCaret" aria-hidden="true" /> : null}
                      </span>
                    </div>
                    {!g.isExhibition && String(g.homeTgid) !== "511" ? <div className="matchupMeta">
                      ({g.homeRecord}, {g.homeConfRecord} {g.homeConfName})
                    </div> : null}

                    <div className="matchupRow">
                      <MatchupTeamLink tgid={g.awayTgid} name={g.awayName} isExhibition={g.isExhibition} className="matchupTeam">
                        <div className="bracketTeam">
                          {g.awayLogo ? <img className="matchupLogo" src={g.awayLogo} alt="" loading="lazy" referrerPolicy="no-referrer" /> : null}
                          <span className="matchupTeamName">{g.awayName}</span>
                          {isFinal && awayWins ? <span className="bracketPill">Champion</span> : null}
                        </div>
                      </MatchupTeamLink>
                      <span className="matchupScore">
                        {g.awayScore ?? "-"}
                        {awayWins ? <span className="winnerCaret" aria-hidden="true" /> : null}
                      </span>
                    </div>
                    {!g.isExhibition && String(g.awayTgid) !== "511" ? <div className="matchupMeta">
                      ({g.awayRecord}, {g.awayConfRecord} {g.awayConfName})
                    </div> : null}
                  </div>
                );
              })
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
