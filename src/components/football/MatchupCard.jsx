import { Fragment } from "react";
import MatchupTeamLink from "./MatchupTeamLink";
import { SENIOR_BOWL_LOGO_URL } from "../../domain/games/postseasonMeta";

export default function MatchupCard({ matchup, compact = false, seasonYear }) {
  const r = matchup;
  return (
    <div className={`matchupCard${compact ? " dynastyHomeScoreCard" : ""}`}
      data-final={compact ? r.awayScore != null && r.homeScore != null : undefined}>
      {r.isExhibition && (
        <div className="matchupTeam">
          <img className="matchupLogo" src={SENIOR_BOWL_LOGO_URL} alt="" loading="lazy" />
          {r.bowlName}
        </div>
      )}
      {["away", "home"].map((side) => (
        <Fragment key={side}>
          <div className="matchupRow">
            <MatchupTeamLink tgid={r[side + "Tgid"]} name={r[side + "Name"]} isExhibition={r.isExhibition}
              seasonYear={seasonYear} className="matchupTeam">
              {r[side + "Logo"] && <img className="matchupLogo" src={r[side + "Logo"]} alt="" loading="lazy"
                referrerPolicy="no-referrer" onError={compact ? (event) => { event.currentTarget.hidden = true; } : undefined} />}
              <span className="matchupTeamName">
                {r[side + "Rank"] && <small className="dynastyHomeRank">#{r[side + "Rank"]} </small>}
                {r[side + "Name"]}
              </span>
            </MatchupTeamLink>
            <span className="matchupScore">
              {r[side + "Score"]}
              {r.winner === side && <span className="winnerCaret" aria-hidden="true" />}
            </span>
          </div>
          {!compact && !r.isExhibition && (
            <div className="matchupMeta">({r[side + "Record"]}, {r[side + "ConfRecord"]} {r[side + "ConfName"]})</div>
          )}
        </Fragment>
      ))}
    </div>
  );
}
