import { useEffect, useState } from "react";
import CardActionLink from "../../components/CardActionLink";
import StarGlyphs from "../../components/football/StarGlyphs";
import { db } from "../../database/db";
import { positionLabel } from "../../domain/players/playerStatsUtils";
import { isValidRecruitRating } from "../../domain/recruiting/recruitRatings";
import { dynastySeasonToRecruitingClassYear } from "../../domain/recruiting/recruitingClassYear";
import RecruitProfile from "../recruiting/RecruitProfile";
import { buildRecruitingBoards } from "../recruiting/recruitingViewModel";
import { trackedSchoolCommitments } from "./schoolCommitments";

const EMPTY_HOMETOWNS = { cityByIndex: new Map(), stateById: new Map() };
const PREVIEW_COUNT = 6;

export function useSchoolCommitments(data, year, source, archive) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!source || source === "tracked") return;
    let active = true;
    const offseason = source === "offseason";
    const scope = [data.dynastyId, year];
    const table = offseason ? db.offseasonRecruits : db.recruits;
    table.where("[dynastyId+seasonYear]").equals(scope).toArray().then((rows) => {
      if (!active) return;
      const hometowns = data.hometowns ?? EMPTY_HOMETOWNS;
      const { inSeasonRows, offseasonRows, positionRatingMeans } = buildRecruitingBoards({
        recruits: offseason ? [] : rows, offseasonRecruits: offseason ? rows : [],
        classRankings: [], teams: data.teams, allTeamSeasons: data.teams,
        teamLogoRows: [...data.logos].map(([tgid, url]) => ({ tgid, url })),
        overrideRows: [], hometowns, abbreviations: null, sourceSeason: year,
        offseason: offseason ? archive : undefined,
      });
      const byTeam = new Map();
      const controlled = new Set(data.userTeamIds);
      for (const row of offseason ? offseasonRows : inSeasonRows) {
        const id = String(row.committedTeamId);
        if (!row.committed || row.transfer || !controlled.has(id)) continue;
        if (!byTeam.has(id)) byTeam.set(id, []);
        byTeam.get(id).push(row);
      }
      for (const entries of byTeam.values()) entries.sort((a, b) => a.nationalRank - b.nationalRank);
      setResult({ data, year, source, archive, hasBoard: rows.length > 0, byTeam, positionRatingMeans });
    }).catch(() => {
      if (active) setResult({ data, year, source, archive, error: true });
    });
    return () => { active = false; };
  }, [data, year, source, archive]);
  return result?.data === data && result.year === year && result.source === source && result.archive === archive
    ? result : null;
}

export default function SchoolCommitments({ board, source, year, teamId, weeks, through, data }) {
  const [selected, setSelected] = useState(null);
  const full = board?.hasBoard;
  const rows = full ? board.byTeam.get(teamId) ?? [] : trackedSchoolCommitments(weeks, through, teamId);
  const classYear = dynastySeasonToRecruitingClassYear(year);
  const render = (recruit) => {
    const position = recruit.positionName || (recruit.athlete ? "ATH" :
      recruit.position == null ? "" : positionLabel(recruit.position));
    const hometown = [recruit.city ?? data.hometowns?.cityByIndex.get(recruit.hometownId),
      recruit.state ?? data.hometowns?.stateById.get(recruit.stateId)].filter(Boolean).join(", ");
    const metadata = [position, hometown, recruit.nationalRank != null && `#${recruit.nationalRank} national`]
      .filter(Boolean).join(" · ");
    return <li key={recruit.prid}>
      <div className="playerIdentityText">
        {full ? <button type="button" className="tableLink playerIdentityPrimary" onClick={() => setSelected(recruit)}>
          {recruit.name}
        </button> : <span className="playerIdentityPrimary">{recruit.name}</span>}
        {metadata && <span className="playerIdentitySecondary">{metadata}</span>}
      </div>
      <div className="schoolCommitmentRating">
        {isValidRecruitRating(recruit.overallRating) && <strong>{recruit.overallRating} <span>OVR</span></strong>}
        {Number.isInteger(recruit.stars) && recruit.stars >= 1 && recruit.stars <= 5 &&
          <StarGlyphs count={recruit.stars} ariaLabel={`${recruit.stars} stars`} />}
      </div>
    </li>;
  };

  return <section className="dynastyHomeTeamPane schoolCommitments" aria-label="Committed recruits">
    <div className="schoolPhaseHeading">
      <h4>Committed recruits</h4>
      <span className="playerIdentitySecondary">Class of {classYear}{full ? ` · ${rows.length} committed` : ""}</span>
    </div>
    {rows.length > 0 && <>
      {!full && <p className="kicker">Tracked highlights only. No full board saved for this edition.</p>}
      <ul>{rows.slice(0, PREVIEW_COUNT).map(render)}</ul>
      {rows.length > PREVIEW_COUNT && <details className="dynastyHomeDetails dynastyHomeTeamMore">
        <summary>Show {rows.length - PREVIEW_COUNT} more</summary>
        <ul>{rows.slice(PREVIEW_COUNT).map(render)}</ul>
      </details>}
    </>}
    {!rows.length && <p className="kicker" role={source !== "tracked" && !board ? "status" : undefined}>{
      full ? "No recruits committed to this school on the saved board." :
      source !== "tracked" && !board ? "Loading commitments…" :
      board?.error ? "Could not load the recruiting board." :
      "No commitments tracked for this school through this edition."
    }</p>}
    <CardActionLink to="/recruiting">Recruiting</CardActionLink>
    {full && selected && <RecruitProfile dynastyId={data.dynastyId} recruit={selected}
      positionRatingMeans={board.positionRatingMeans} onClose={() => setSelected(null)} />}
  </section>;
}
