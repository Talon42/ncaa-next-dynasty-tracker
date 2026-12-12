import ProfileLink from "../../components/football/ProfileLink";
import { schoolHeroColors } from "../../services/schoolHeroPalette.js";
import { coachContract } from "../../domain/coaches/coachContract";

export default function SchoolSpotlight({ teamId, school, mascot, logo, year, record, conferenceRecord, conference, note, coach, children, linkSchool = true, rank }) {
  const coachName = [coach?.firstName, coach?.lastName].filter(Boolean).join(" ");
  const contract = coachContract(coach);
  const { gradient, accent } = schoolHeroColors(school, mascot);
  const teamTitle = <>{school}{mascot && <>{" "}<span className="schoolSpotlightMascot">{mascot}</span></>}</>;
  return (
    <header className="schoolSpotlight" style={{ "--school-spotlight-base": gradient ?? undefined, "--school-hero-accent": accent ?? undefined }}>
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
