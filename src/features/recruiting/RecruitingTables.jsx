import { useState } from "react";
import RecruitingStars from "../../components/football/RecruitingStars";

const RECRUIT_SORT_COLUMNS = [
  ["rank", "Rank"], ["name", "Name"], ["position", "Pos"], ["height", "Height"],
  ["weight", "Weight"], ["caliber", "Caliber"], ["tendency", "Tendency"],
  ["hometown", "Hometown"], ["state", "State"], ["interestedTeams", "Interested Teams"],
  ["stage", "Stage"], ["commitment", "Commitment"],
];
const PROSPECT_DETAIL_COLUMNS = new Set(["height", "weight", "tendency", "state"]);
const CLASS_RANKING_COLUMNS = [
  ["rank", "Rank"], ["school", "School"], ["totalCommitments", "Commits"],
  ["fiveStarCommitments", "5 Star"], ["fourStarCommitments", "4 Star"],
  ["threeStarCommitments", "3 Star"], ["twoStarCommitments", "2 Star"],
  ["oneStarCommitments", "1 Star"], ["classAverageHundredths", "Average"],
  ["recruitingPointsHundredths", "Points"],
];

export function Stars({ count }) {
  return count == null ? "—" : <RecruitingStars count={count} />;
}

export function InterestedTeamLogo({ team }) {
  const [failed, setFailed] = useState(false);
  if (failed || !team.logoUrl) {
    return <span className="recruitInterestedTeamFallback" title={team.name}>{team.abbreviation}</span>;
  }
  return <img className="recruitInterestedTeamLogo" src={team.logoUrl} alt={team.name} title={team.name}
    loading="lazy" onError={() => setFailed(true)} />;
}

export function ClassRankingsTable({ classSortKey, classSortDir, clickClassSort, sortedClassRows, openTeamProspects }) {
  return (
    <div className="tableWrap statsTableWrap" tabIndex={0}>
      <table className="table statsTable playerStatsTable teamRostersTable">
        <colgroup>
          <col className="playerStatsRankCol" />
          <col className="playerStatsNameColWidth" />
          {CLASS_RANKING_COLUMNS.slice(2).map(([key]) => <col key={key} className="playerStatsStatCol" />)}
        </colgroup>
        <thead><tr>{CLASS_RANKING_COLUMNS.map(([key, label]) => (
          <th key={key} scope="col"
            className={key === "rank" ? "rankCol" : key === "school" ? "playerStatsNameCol" : "statCol"}
            aria-sort={classSortKey === key ? (classSortDir === "asc" ? "ascending" : "descending") : "none"}
            onClick={() => clickClassSort(key)}
            style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
            title={`Sort by ${label}`}>
            {label.toUpperCase()}{classSortKey === key ? <span className="tableSortIndicator" aria-hidden="true">{classSortDir === "asc" ? "↑" : "↓"}</span> : null}
          </th>
        ))}</tr></thead>
        <tbody>{sortedClassRows.map((row) => (
          <tr key={row.tgid}>
            <td data-label="Rank" className="rankCol">{row.rank}</td>
            <td data-label="School" className="playerStatsNameCol">
              <span className="rosterNameCell">
                {row.logoUrl && <img className="teamLogo" src={row.logoUrl} alt="" aria-hidden="true"
                  onError={(event) => { event.currentTarget.style.display = "none"; }} />}
                <button type="button" className="tableLink recruitClassLink" onClick={() => openTeamProspects(row.tgid)}>{row.school}</button>
              </span>
            </td>
            <td data-label="Commits" className="statCol">{row.totalCommitments}</td>
            <td data-label="5 Star" className="statCol">{row.fiveStarCommitments}</td>
            <td data-label="4 Star" className="statCol">{row.fourStarCommitments}</td>
            <td data-label="3 Star" className="statCol">{row.threeStarCommitments}</td>
            <td data-label="2 Star" className="statCol">{row.twoStarCommitments}</td>
            <td data-label="1 Star" className="statCol">{row.oneStarCommitments}</td>
            <td data-label="Average" className="statCol">{(row.classAverageHundredths / 100).toFixed(2)}</td>
            <td data-label="Points" className="statCol">
              {row.overflowCorrected ? (
                <span className="recruitingClassCorrectedScore"
                  title={`Corrected by +327.68 from stored score ${(row.originalRecruitingPointsHundredths / 100).toFixed(2)} after detecting a 15-bit RVRP overflow.`}
                  aria-label={`${(row.recruitingPointsHundredths / 100).toFixed(2)} points; corrected from ${(row.originalRecruitingPointsHundredths / 100).toFixed(2)} for a detected storage overflow`}>
                  {(row.recruitingPointsHundredths / 100).toFixed(2)}
                </span>
              ) : (row.recruitingPointsHundredths / 100).toFixed(2)}
            </td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

export function ProspectsTable({ sortKey, sortDir, clickSort, displayed, openProfile }) {
  const [full, setFull] = useState(false);
  // Keep the active sort visible when returning to the compact view.
  const show = (key) => full || key === sortKey || !PROSPECT_DETAIL_COLUMNS.has(key);
  const columns = RECRUIT_SORT_COLUMNS.filter(([key]) => show(key));
  return (
    <div>
      <div className="tableScanControls">
        <button type="button" className="toggleBtn" aria-pressed={full} onClick={() => setFull((value) => !value)}>All columns</button>
      </div>
      <div className="tableWrap statsTableWrap tableScanWrap" data-expanded={full ? "" : undefined} tabIndex={0}>
      <table className="table statsTable playerStatsTable recruitingTable tableScan" data-expanded={full ? "" : undefined}>
        <colgroup>{columns.map(([key]) => <col key={key} className={key === "rank" ? "tableScanRank" : key === "name" ? "tableScanIdentity" : `recruitColumn-${key}`} />)}</colgroup>
        <thead><tr>
          {columns.map(([key, label]) => (
            <th key={key} scope="col" className={label === "Name" ? "playerStatsNameCol" : undefined}
              aria-sort={sortKey === key ? (sortDir === "asc" ? "ascending" : "descending") : "none"}>
              <button type="button" className="recruitSortButton" onClick={() => clickSort(key)}
                aria-label={`Sort by ${label}${sortKey === key ? `, ${sortDir === "asc" ? "ascending" : "descending"}` : ""}`}>
                {label.toUpperCase()}{sortKey === key ? <span className="tableSortIndicator" aria-hidden="true">{sortDir === "asc" ? "↑" : "↓"}</span> : null}
              </button>
            </th>
          ))}
        </tr></thead>
        <tbody>
          {displayed.map((recruit) => (
            <tr key={recruit.prid}>
              <td data-label="Rank">{recruit.rank}</td>
              <td data-label="Name" className="playerStatsNameCol">
                <button type="button" className="tableLink recruitName" onClick={() => openProfile(recruit)}>
                  {recruit.name}
                </button>
              </td>
              <td data-label="Pos">{recruit.positionName || "—"}</td>
              {show("height") && <td data-label="Height">{recruit.heightLabel || "—"}</td>}
              {show("weight") && <td data-label="Weight">{recruit.weightLabel || "—"}</td>}
              <td data-label="Caliber"><Stars count={recruit.stars} /></td>
              {show("tendency") && <td data-label="Tendency">{recruit.tendency || "—"}</td>}
              {show("hometown") && <td data-label="Hometown">{recruit.city || "—"}</td>}
              {show("state") && <td data-label="State">{recruit.state || "—"}</td>}
              <td data-label="Interested Teams">
                {recruit.committed || !recruit.schools.length ? "—" : (
                  <span className="recruitInterestedTeamLogos">
                    {recruit.schools.slice(0, 3).map((team) => (
                      <InterestedTeamLogo key={team.tgid} team={team} />
                    ))}
                  </span>
                )}
              </td>
              <td data-label="Stage">{recruit.stageName}</td>
              <td data-label="Commitment">
                {recruit.committed ? (
                  <span className="recruitCommitmentTeam">
                    {recruit.committedTeamLogoUrl && (
                      <img className="teamLogo recruitCommittedTeamTableLogo" src={recruit.committedTeamLogoUrl}
                        alt="" aria-hidden="true" onError={(event) => { event.currentTarget.style.display = "none"; }} />
                    )}
                    <span>{recruit.committedTeamName || "—"}</span>
                  </span>
                ) : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}
