import { useState } from "react";
import { Link } from "react-router-dom";
import TeamCell from "../../components/football/TeamCell";
import { positionLabel } from "../../domain/players/playerStatsUtils";
import { isValidRecruitRating } from "../../domain/recruiting/recruitRatings";

export default function RecruitCommitments({ rows, offseason, data, year }) {
  const weeks = Object.keys(offseason?.commitmentWeeks ?? {}).map(Number).sort((a, b) => b - a);
  const [selected, setSelected] = useState(null);
  const week = weeks.includes(selected) ? selected : weeks[0];
  const shown = offseason ? offseason.commitmentWeeks?.[week] : rows;
  const empty = shown ? "No new commitments were recorded for this week." :
    offseason && offseason.commitmentWeeks ? "No offseason recruiting weeks have finished yet." :
    offseason ? "Refresh the recruiting save to load its commitment history." :
    "No commitment history for this week. Refresh consecutive weekly saves to track new commits.";

  return <section className="dynastyHomeDigest dynastyHomeRecruitCommitments" aria-labelledby="dynasty-home-recruit-commitments">
    <div className="dynastyHomePollHeader">
      <h2 id="dynasty-home-recruit-commitments">Top recruit commitments</h2>
      {!!weeks.length && <select aria-label="Recruiting week" value={week} onChange={(event) => setSelected(Number(event.target.value))}>
        {weeks.map((item) => <option key={item} value={item}>Recruiting Week {item}</option>)}
      </select>}
    </div>
    {shown?.length ? <ol>{shown.map((recruit) => {
      const { teamId, name, nationalRank, overallRating } = recruit;
      const school = data.names.get(teamId) ?? `Team ${teamId}`;
      return <li key={recruit.prid}>
        <small className="dynastyHomeRank" title={`National recruit rank ${nationalRank}`}>#{nationalRank}</small>
        <span className="playerIdentityPrimary" title={name}>{name}</span>
        <small className="playerIdentitySecondary">{recruit.athlete ? "ATH" :
          recruit.position == null ? "—" : positionLabel(recruit.position)}</small>
        <strong title="Calculated overall rating">{isValidRecruitRating(overallRating) ? `${overallRating} OVR` : "—"}</strong>
        <Link to={`/team/${teamId}?season=${year}`} title={school} aria-label={school}>
          <TeamCell name={data.abbreviations.get(teamId) || school} logoUrl={data.logos.get(teamId)} />
        </Link>
      </li>;
    })}</ol> : <p className="kicker">{empty}</p>}
  </section>;
}
