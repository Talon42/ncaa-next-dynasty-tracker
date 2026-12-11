import StarGlyphs from "./StarGlyphs";
import { schoolVenue } from "../../domain/games/schoolVenue";
import { prestigeStars } from "../../domain/games/schoolProfile";

const glyphs = {
  stadium: <><path d="M3 9v7c0 2.2 4 4 9 4s9-1.8 9-4V9"/><ellipse cx="12" cy="9" rx="9" ry="4"/><path d="M9 20v-4h6v4"/></>,
  location: <><path d="M20 10c0 5-8 10-8 10s-8-5-8-10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
  attendance: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9M16 3.2a4 4 0 0 1 0 7.6"/><circle cx="9" cy="7" r="4"/></>,
  rank: <path d="M8 21H3v-7h5m8 7h5v-9h-5M8 21V4h8v17H8Z"/>,
};

function SchoolGlyph({ name }) {
  return <svg className="schoolSummaryGlyph" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {glyphs[name]}
  </svg>;
}

export default function SchoolSummary({ team, coach, schoolName, spotlight = false }) {
  const profile = team?.schoolProfile;
  const venue = schoolVenue(team, schoolName);
  const location = [profile?.city, profile?.state].filter(Boolean).join(", ");
  const prestige = [
    ["Program prestige", team?.tmpr],
    ["Academic prestige", profile?.academicPrestige],
    ["Coach prestige", coach?.hcPrestige],
  ].filter(([, value]) => prestigeStars(value));
  const metrics = [
    ["Average attendance", profile?.averageAttendance?.toLocaleString("en-US"), "attendance"],
    ["Stadium rank", profile?.stadiumRank == null ? null : `#${profile.stadiumRank}`, "rank"],
  ].filter(([, value]) => value != null);

  if (!profile && !prestige.length && !venue) return null;
  return <section className={`schoolSummary${spotlight ? " schoolSummarySpotlight" : ""}`} aria-label="School summary">
    <div className="schoolSummaryVenue">
      <span className="schoolSummaryVenueMark"><SchoolGlyph name="stadium" /></span>
      <div>
        {spotlight && <span className="schoolSummaryEyebrow">Home field</span>}
        <h4 title={venue?.reference ? "Published home venue; no stadium was stored for this season" : undefined}>
          {venue?.name || "School profile"}
        </h4>
        {location && <span className="schoolSummaryLocation playerIdentitySecondary"><SchoolGlyph name="location" />{location}</span>}
      </div>
    </div>
    {!!metrics.length && <div className="schoolSummaryGroup schoolSummaryFacts">
      {metrics.map(([label, value, glyph]) => <dl key={label}>
        <dt>{spotlight ? <span className="schoolSummaryFactMark"><SchoolGlyph name={glyph} /></span>
          : <SchoolGlyph name={glyph} />}{label}</dt>
        <dd>{value}</dd>
      </dl>)}
    </div>}
    {!!prestige.length && <div className="schoolSummaryGroup schoolSummaryPrestige">
      {prestige.map(([label, value]) => <dl key={label}>
        <dt>{label}</dt>
        <dd><StarGlyphs count={value} ariaLabel={`${label} ${value} out of 6`} title={`${value}/6`} /></dd>
      </dl>)}
    </div>}
    {!profile && <p className="kicker">Refresh this season’s save for attendance and academic details.</p>}
  </section>;
}
