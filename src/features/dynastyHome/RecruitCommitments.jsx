import ProfileLink from "../../components/football/ProfileLink";
import TeamCell from "../../components/football/TeamCell";
import StarGlyphs from "../../components/football/StarGlyphs";
import { positionLabel } from "../../domain/players/playerStatsUtils";
import { isValidRecruitRating } from "../../domain/recruiting/recruitRatings";

export default function RecruitCommitments({ rows, recruitingWeek, data, year }) {
  const empty = rows ? "No new commitments were recorded for this week." :
    recruitingWeek != null ? "No commitment report for this recruiting week yet." :
    "No commitment history for this week. Refresh consecutive weekly saves to track new commits.";

  return <section className="dynastyHomeDigest dynastyHomeRecruitCommitments" aria-labelledby="dynasty-home-recruit-commitments">
    <h2 id="dynasty-home-recruit-commitments">Top recruit commitments</h2>
    {rows?.length ? <ol>{rows.map((recruit) => {
      const { teamId, name, nationalRank, overallRating } = recruit;
      const school = data.names.get(teamId) ?? `Team ${teamId}`;
      const position = recruit.athlete ? "ATH" : recruit.position == null ? "" : positionLabel(recruit.position);
      const hometown = [data.hometowns?.cityByIndex.get(recruit.hometownId),
        data.hometowns?.stateById.get(recruit.stateId)].filter(Boolean).join(", ");
      const details = [position, `#${nationalRank} recruit`, hometown].filter(Boolean).join(" · ");
      return <li key={recruit.prid}>
        <div className="playerIdentityText">
          <span className="playerIdentityPrimary" title={name}>{name}</span>
          <small className="playerIdentitySecondary" title={details}>{details}</small>
        </div>
        {Number.isInteger(recruit.stars) && recruit.stars >= 1 && recruit.stars <= 5 ?
          <StarGlyphs count={recruit.stars} ariaLabel={`${recruit.stars} stars`} title={`${recruit.stars}-star recruit`} /> :
          <small className="playerIdentitySecondary" title="Star rating not available">—</small>}
        <strong title="Calculated overall rating">{isValidRecruitRating(overallRating) ? `${overallRating} OVR` : "—"}</strong>
        <ProfileLink to={`/team/${teamId}?season=${year}`} title={school} aria-label={school}>
          <TeamCell name={data.abbreviations.get(teamId) || school} logoUrl={data.logos.get(teamId)} />
        </ProfileLink>
      </li>;
    })}</ol> : <p className="kicker">{empty}</p>}
  </section>;
}
