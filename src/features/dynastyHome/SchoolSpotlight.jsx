import { useEffect, useState } from "react";
import ProfileLink from "../../components/football/ProfileLink";
import { schoolHeroPalette, schoolHeroSecondaryColor } from "../../services/schoolHeroPalette.js";
import { pickTeamPrimaryColor } from "../../services/teamColorService";
import { coachContract } from "../../domain/coaches/coachContract";

export default function SchoolSpotlight({ teamId, school, mascot, logo, year, record, conferenceRecord, conference, note, coach, children, linkSchool = true, rank, primaryColor }) {
  const coachName = [coach?.firstName, coach?.lastName].filter(Boolean).join(" ");
  const contract = coachContract(coach);
  const [fallbackPrimary, setFallbackPrimary] = useState(null);
  const needsPrimary = schoolHeroSecondaryColor(school, mascot) === "#FFFFFF" && !primaryColor;
  useEffect(() => {
    // A multi-school dynasty can render multiple heroes with no shared primary.
    if (!needsPrimary) return;
    let active = true;
    pickTeamPrimaryColor(school).then((color) => {
      if (active) setFallbackPrimary({ school, color });
    }).catch(() => {});
    return () => { active = false; };
  }, [needsPrimary, school]);
  const palette = schoolHeroPalette(school, mascot, primaryColor ??
    (fallbackPrimary?.school === school ? fallbackPrimary.color : null));
  const teamTitle = <>{school}{mascot && <>{" "}<span className="schoolSpotlightMascot">{mascot}</span></>}</>;
  return (
    <header className="schoolSpotlight" data-light-accent-backing={palette?.lightBacking || undefined}
      style={palette ? { "--school-hero-accent": palette.color } : undefined}>
      {logo && <img className="schoolSpotlightWatermark teamLogoWatermark" src={logo} alt="" aria-hidden="true"
        onError={(event) => { event.currentTarget.hidden = true; }} />}
      <div className="schoolSpotlightIdentity">
        {logo && <img className="schoolSpotlightLogo" src={logo} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />}
        <div className="schoolSpotlightText">
          <div className="schoolSpotlightHeading">
            {rank != null && <span className="teamProfileRank" title="Coaches Poll rank">#{rank}</span>}
            <h3>{linkSchool ? <ProfileLink to={`/team/${teamId}?season=${year}`}>{teamTitle}</ProfileLink> : teamTitle}</h3>
          </div>
          {coachName && <div className="schoolSpotlightCoach" aria-label="Head coach">
            {coach.ccid ? <ProfileLink to={`/coach/${encodeURIComponent(coach.ccid)}`}>{coachName}</ProfileLink> : <strong>{coachName}</strong>}
            {contract && <span>Contract: Year {contract.year} of {contract.totalYears}</span>}
          </div>}
          <div className="schoolSpotlightRecord">
            <span aria-label={`Overall record ${record}`}>{record} overall</span>
            {conferenceRecord && <span>{conferenceRecord} {conference}</span>}
            {note && <span>{note}</span>}
          </div>
        </div>
      </div>
      {children}
    </header>
  );
}
