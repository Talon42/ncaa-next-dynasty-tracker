import ProfileLink from "../../components/football/ProfileLink";
import { TEAM_LOGO_FALLBACK } from "../../components/football/teamLogoFallback";
import { logoUrlForTeamName } from "../../services/teamLogoName";

const empty = new Map();

export function RecordSchoolLogo({ src }) {
  return <img className="playerRecordSchoolLogo" src={src || TEAM_LOGO_FALLBACK} alt="" loading="lazy"
    referrerPolicy="no-referrer" onError={(event) => {
      const img = event.currentTarget;
      if (img.getAttribute("src") !== TEAM_LOGO_FALLBACK) img.src = TEAM_LOGO_FALLBACK;
    }} />;
}

export default function RecordSchool({ name, teamId, year, logos = empty, historicalLogos = empty }) {
  if (!name) return null;
  const logo = logos.get(String(teamId)) || logoUrlForTeamName(name, historicalLogos);
  return <span className="playerRecordSchool">
    <RecordSchoolLogo src={logo} />
    {teamId != null && year != null ? <ProfileLink to={`/team/${teamId}?season=${year}`}>{name}</ProfileLink> : <span>{name}</span>}
  </span>;
}
