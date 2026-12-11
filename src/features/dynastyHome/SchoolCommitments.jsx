import { useEffect, useState } from "react";
import CardActionLink from "../../components/CardActionLink";
import StarGlyphs from "../../components/football/StarGlyphs";
import { db } from "../../database/db";
import { positionLabel } from "../../domain/players/playerStatsUtils";
import { isValidRecruitRating } from "../../domain/recruiting/recruitRatings";
import { dynastySeasonToRecruitingClassYear } from "../../domain/recruiting/recruitingClassYear";
import RecruitProfile from "../recruiting/RecruitProfile";
import { buildRecruitingBoards } from "../recruiting/recruitingViewModel";
import { mergeSchoolCommitmentBoards, trackedSchoolCommitments } from "./schoolCommitmentData.js";

const EMPTY_HOMETOWNS = { cityByIndex: new Map(), stateById: new Map() };
const PREVIEW_COUNT = 6;

export function useSchoolCommitments(data, year, source, archive) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!source || source === "tracked") return;
    let active = true;
    const offseason = source === "offseason";
    const scope = [data.dynastyId, year];
    const fromSeason = db.recruits.where("[dynastyId+seasonYear]").equals(scope).toArray();
    const fromOffseason = offseason ? db.offseasonRecruits.where("[dynastyId+seasonYear]").equals(scope).toArray() : [];
    Promise.all([fromSeason, fromOffseason]).then(([seasonRows, laterRows]) => {
      if (!active) return;
      const build = (recruits, offseasonRecruits) => buildRecruitingBoards({
        recruits, offseasonRecruits,
        classRankings: [], teams: data.teams, allTeamSeasons: data.teams,
        teamLogoRows: [...data.logos].map(([tgid, url]) => ({ tgid, url })),
        overrideRows: [], hometowns: data.hometowns ?? EMPTY_HOMETOWNS,
        abbreviations: null, sourceSeason: year,
        offseason: offseasonRecruits.length ? archive : undefined,
      });
      // Keep these separate: the general Recruiting view joins by PRID, but the
      // offseason rebuild can assign a carried recruit a different ID.
      const original = build(seasonRows, []);
      const later = laterRows.length ? build([], laterRows) : null;
      const merged = mergeSchoolCommitmentBoards(original.inSeasonRows, later?.offseasonRows ?? []);
      const byTeam = new Map();
      const controlled = new Set(data.userTeamIds);
      for (const row of merged) {
        const id = String(row.committedTeamId);
        if (!controlled.has(id)) continue;
        if (!byTeam.has(id)) byTeam.set(id, []);
        byTeam.get(id).push(row);
      }
      setResult({ data, year, source, archive, hasBoard: seasonRows.length > 0 || laterRows.length > 0, byTeam,
        positionRatingMeans: later?.positionRatingMeans ?? original.positionRatingMeans });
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
  const saved = full ? board.byTeam.get(teamId) ?? [] : [];
  const partial = source === "carried" || !full;
  const highlights = partial ? trackedSchoolCommitments(weeks, through, teamId) : [];
  const rows = [...saved, ...highlights];
  const freshman = rows.filter((row) => !row.transfer);
  const transfers = rows.filter((row) => row.transfer);
  const classYear = dynastySeasonToRecruitingClassYear(year);
  const render = (recruit) => {
    const position = recruit.positionName || (recruit.athlete ? "ATH" :
      recruit.position == null ? "" : positionLabel(recruit.position));
    const hometown = [recruit.city ?? data.hometowns?.cityByIndex.get(recruit.hometownId),
      recruit.state ?? data.hometowns?.stateById.get(recruit.stateId)].filter(Boolean).join(", ");
    const metadata = [position, recruit.transfer && (recruit.transferFromName ? `Transfer from ${recruit.transferFromName}` : "Incoming transfer"), recruit.transfer ? null : hometown, recruit.nationalRank != null && `#${recruit.nationalRank} national`]
      .filter(Boolean).join(" · ");
    return <li key={recruit.commitmentKey ?? `tracked:${recruit.prid}`}>
      <div className="playerIdentityText">
        {recruit.commitmentKey ? <button type="button" className="tableLink playerIdentityPrimary" onClick={() => setSelected(recruit)}>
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

  const list = (entries, label) => entries.length > 0 && <>
    <ul aria-label={label}>{entries.slice(0, PREVIEW_COUNT).map(render)}</ul>
    {entries.length > PREVIEW_COUNT && <details className="dynastyHomeDetails dynastyHomeTeamMore">
      <summary>Show {entries.length - PREVIEW_COUNT} more {label.toLowerCase()}</summary>
      <ul>{entries.slice(PREVIEW_COUNT).map(render)}</ul>
    </details>}
  </>;

  return <section className="dynastyHomeTeamPane schoolCommitments" aria-label="Committed recruits">
    <div className="schoolPhaseHeading">
      <h4>Committed recruits</h4>
      <span className="playerIdentitySecondary">Class of {classYear}{!partial ? ` · ${freshman.length} committed${transfers.length ? ` · ${transfers.length} ${transfers.length === 1 ? "transfer" : "transfers"}` : ""}` : ""}</span>
    </div>
    {rows.length > 0 && <>
      {partial && <p className="kicker">{source === "carried" && full
        ? "Regular-season commits plus tracked offseason highlights. No full board saved for this edition."
        : "Tracked highlights only. No full board saved for this edition."}</p>}
      {list(freshman, "Recruits")}
      {transfers.length > 0 && <>
        <h5 className="dynastyHomeKicker schoolTransferHeading">Incoming transfers</h5>
        {list(transfers, "Transfers")}
      </>}
    </>}
    {!rows.length && <p className="kicker" role={source !== "tracked" && !board ? "status" : undefined}>{
      full && !partial ? "No recruits or incoming transfers committed on the saved board." :
      source !== "tracked" && !board ? "Loading commitments…" :
      board?.error ? "Could not load the recruiting board." :
      "No commitments tracked for this school through this edition."
    }</p>}
    <CardActionLink to="/recruiting">Recruiting</CardActionLink>
    {full && selected && <RecruitProfile dynastyId={data.dynastyId} recruit={selected}
      positionRatingMeans={board.positionRatingMeans} onClose={() => setSelected(null)} />}
  </section>;
}
