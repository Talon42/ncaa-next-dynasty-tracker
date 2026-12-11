import { Fragment } from "react";
import DynastyScoreIdentity from "./DynastyScoreIdentity";
import GameTiming from "./GameTiming";
import MatchupTeamLink from "./MatchupTeamLink";
import { SENIOR_BOWL_LOGO_URL } from "../../domain/games/postseasonMeta";

function CompactMatchupMark({ name, src }) {
  const initials = String(name ?? "").trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase();
  return <span className="dynastyHomeScoreMark" aria-hidden="true">
    {src && <img key={src} className="matchupLogo" src={src} alt="" loading="lazy" referrerPolicy="no-referrer"
      onError={(event) => { event.currentTarget.hidden = true; }} />}
    <span className="dynastyHomeScoreInitials">{initials || "?"}</span>
  </span>;
}

export default function MatchupCard({ matchup, compact = false, seasonYear }) {
  const r = matchup;
  const final = r.awayScore != null && r.homeScore != null;
  return (
    <div className={`matchupCard${compact ? " dynastyHomeScoreCard" : ""}`}
      data-final={compact ? final : undefined}>
      {r.isExhibition && (
        <div className="matchupTeam">
          <img className="matchupLogo" src={SENIOR_BOWL_LOGO_URL} alt="" loading="lazy" />
          {r.bowlName}
        </div>
      )}
      {compact && r.eventLabel && <div className="dynastyHomeGameEvent">{r.eventLabel}</div>}
      {["away", "home"].map((side) => (
        <Fragment key={side}>
          <div className="matchupRow">
            <MatchupTeamLink tgid={r[side + "Tgid"]} name={r[side + "Name"]} isExhibition={r.isExhibition}
              seasonYear={seasonYear} className="matchupTeam">
              {compact ? <CompactMatchupMark name={r[side + "Name"]} src={r[side + "Logo"]} /> :
                r[side + "Logo"] && <img className="matchupLogo" src={r[side + "Logo"]} alt="" loading="lazy" referrerPolicy="no-referrer" />}
              {compact && !final && r[side + "Rank"] && <small className="dynastyHomeRank">#{r[side + "Rank"]} </small>}
              {compact && final ? <DynastyScoreIdentity name={r[side + "Name"]} rank={r[side + "Rank"]} record={r[side + "Record"]} />
                : <span className={compact ? "matchupTeamName playerIdentityPrimary" : "matchupTeamName"} title={compact ? r[side + "Name"] : undefined}>
                  {!compact && r[side + "Rank"] && <small className="dynastyHomeRank">#{r[side + "Rank"]} </small>}{r[side + "Name"]}
                </span>}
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
      {compact && <GameTiming kickoffMinutes={r.kickoffMinutes} />}
    </div>
  );
}
