import ProfileLink from "../../components/football/ProfileLink";

export default function SchoolSpotlight({ teamId, school, logo, year, record, conferenceRecord, conference, note, children }) {
  return (
    <header className="schoolSpotlight">
      {logo && <img className="schoolSpotlightWatermark teamLogoWatermark" src={logo} alt="" aria-hidden="true"
        onError={(event) => { event.currentTarget.hidden = true; }} />}
      <div className="schoolSpotlightIdentity">
        {logo && <img className="schoolSpotlightLogo" src={logo} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />}
        <h3><ProfileLink to={`/team/${teamId}?season=${year}`}>{school}</ProfileLink></h3>
        <div className="schoolSpotlightRecord">
          <span aria-label={`Overall record ${record}`}>{record} overall</span>
          {conferenceRecord && <span>{conferenceRecord} {conference}</span>}
          {note && <span>{note}</span>}
        </div>
      </div>
      <div className="schoolSpotlightFocus">{children}</div>
    </header>
  );
}
