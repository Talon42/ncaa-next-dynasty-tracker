import { useEffect, useState } from "react";
import { db } from "../../database/db";
import { dynastySeasonToRecruitingClassYear } from "../../domain/recruiting/recruitingClassYear";
import { schoolCommitmentHighlights, seniorHeavyPositions } from "./schoolDashboardPhase";

export function useSchoolRecruiting(dynastyId, year, enabled, latest, compact) {
  const classYear = dynastySeasonToRecruitingClassYear(year);
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!enabled || !latest || dynastyId == null || classYear == null) return undefined;
    let active = true;
    Promise.all([
      compact ? db.offseasonRecruits.where("[dynastyId+seasonYear]").equals([dynastyId, year]).toArray() : [],
      db.recruitingClassRankings.where("[dynastyId+seasonYear]").equals([dynastyId, classYear]).toArray(),
    ]).then(([rows, rankings]) => {
      if (!active) return;
      const board = new Map();
      for (const row of rows) {
        if (row.committedTeamId == null || row.transfer) continue;
        const id = String(row.committedTeamId);
        if (!board.has(id)) board.set(id, []);
        board.get(id).push({ ...row, name: [row.firstName, row.lastName].filter(Boolean).join(" ") });
      }
      const sorted = rankings.slice().sort((first, second) => second.recruitingPointsHundredths - first.recruitingPointsHundredths);
      const ranks = new Map();
      let previous, rank;
      sorted.forEach((row, index) => {
        if (index === 0 || row.recruitingPointsHundredths !== previous) rank = index + 1;
        previous = row.recruitingPointsHundredths;
        ranks.set(String(row.tgid), rank);
      });
      setResult({ dynastyId, classYear, board: rows.length ? board : null, ranks });
    }).catch(() => {});
    return () => { active = false; };
  }, [dynastyId, classYear, year, enabled, latest, compact]);
  return enabled && latest && result?.dynastyId === dynastyId && result?.classYear === classYear ? result : null;
}

export default function SchoolRecruitingFocus({ teamId, year, week, archive, data, recruiting, compact }) {
  const classYear = dynastySeasonToRecruitingClassYear(year);
  const highlights = schoolCommitmentHighlights(archive, week, teamId);
  const needs = compact ? [] : seniorHeavyPositions(data.stats?.players?.values() ?? [], teamId);
  const rank = recruiting?.ranks.get(teamId);
  const schoolBoard = recruiting?.board ? recruiting.board.get(teamId) ?? [] : null;
  const count = schoolBoard?.length;
  return <section className="schoolRecruitingFocus" aria-label="Recruiting outlook">
    <div className="schoolPhaseHeading">
      <h4>{classYear} recruiting class</h4>
    </div>
    {(compact || rank != null) && <div className="schoolPhaseFacts">
      {rank != null && <span><strong>#{rank}</strong> final class rank</span>}
      {compact && count != null && <span><strong>{count}</strong> {count === 1 ? "commitment" : "commitments"} on the saved board</span>}
      {compact && highlights.length > 0 && <span>Latest tracked commit: <strong>{highlights[0].name}</strong></span>}
      {compact && !highlights.length && count == null && rank == null && <span className="kicker">No saved recruiting updates yet.</span>}
    </div>}
    {!compact && <div className="schoolRecruitingDetails">
      <div className="dynastyHomeTeamPane">
        <h4>Roster outlook</h4>
        {needs.length ? <ul>{needs.map(({ position, senior, total }) => <li key={position}>
          <strong>{position}</strong><span>{senior} of {total} listed players are seniors</span>
        </li>)}</ul> : <p className="kicker">No senior-heavy groups in the available roster.</p>}
      </div>
    </div>}
  </section>;
}
