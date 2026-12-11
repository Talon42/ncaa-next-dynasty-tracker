import StarGlyphs from "../../components/football/StarGlyphs";
import { prestigeStars } from "../../domain/games/schoolProfile";

export default function SchoolSummary({ team, coach }) {
  const profile = team?.schoolProfile;
  const location = [profile?.city, profile?.state].filter(Boolean).join(", ");
  const prestige = [
    ["Program prestige", team?.tmpr],
    ["Academic prestige", profile?.academicPrestige],
    ["Coach prestige", coach?.hcPrestige],
  ].flatMap(([label, value]) => prestigeStars(value) ? [[label, value]] : []);

  if (!profile && !prestige.length) return null;
  return <section className="mySchoolSummary" aria-label="School summary">
    <div className="mySchoolVenue">
      <h4>{profile?.stadiumName || "School profile"}</h4>
      {location && <span className="playerIdentitySecondary">{location}</span>}
    </div>
    {profile?.averageAttendance != null && <dl>
      <dt>Average attendance</dt>
      <dd>{profile.averageAttendance.toLocaleString("en-US")}</dd>
    </dl>}
    {profile?.stadiumRank != null && <dl>
      <dt>Stadium rank</dt>
      <dd>#{profile.stadiumRank}</dd>
    </dl>}
    {prestige.map(([label, value]) => <dl key={label}>
      <dt>{label}</dt>
      <dd><StarGlyphs count={value} ariaLabel={`${label} ${value} out of 6`} title={`${value}/6`} /></dd>
    </dl>)}
    {!profile && <p className="kicker">Refresh this season’s save for stadium, attendance, and academic details.</p>}
  </section>;
}
