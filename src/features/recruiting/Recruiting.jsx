import { RouteDetailActive } from "../../components/football/ProfileLink";
import { useContext, useState } from "react";
import PageHeader from "../../components/PageHeader";
import { getConferenceName } from "../../domain/games/conferences";
import RecruitProfile from "./RecruitProfile";
import { ClassRankingsTable, ProspectsTable } from "./RecruitingTables";
import { recruitSortValue } from "./recruitingViewModel";
import useRecruitingData from "./useRecruitingData";

const PAGE_SIZE = 50;

export default function Recruiting({ dynastyId, currentYear, offseasonRecruiting }) {
  const [activeView, setActiveView] = useState("prospects");
  const { classYears, classYear, selectClassYear, data, error, offseason } = useRecruitingData({
    dynastyId, currentYear, offseasonRecruiting,
  });
  const [search, setSearch] = useState("");
  const [boardFilter, setBoardFilter] = useState("all");
  const [positionFilter, setPositionFilter] = useState("");
  const [starsFilter, setStarsFilter] = useState("");
  const [committedConferenceFilter, setCommittedConferenceFilter] = useState("");
  const [committedTeamFilter, setCommittedTeamFilter] = useState("");
  const [classConferenceFilter, setClassConferenceFilter] = useState("");
  const [classSortKey, setClassSortKey] = useState("rank");
  const [classSortDir, setClassSortDir] = useState("asc");
  const [sortKey, setSortKey] = useState("rank");
  const [sortDir, setSortDir] = useState("asc");
  const [page, setPage] = useState(0);
  const routeDetailActive = useContext(RouteDetailActive);
  const [selected, setSelected] = useState(null);

  const term = search.trim().toLowerCase();
  const inSeasonRows = data?.inSeasonRows ?? [];
  const offseasonRows = data?.offseasonRows ?? [];
  const classRankingRows = data?.classRankingRows ?? [];
  const rowsByFilter = {
    all: offseasonRows.length ? offseasonRows : inSeasonRows,
    "in-season": inSeasonRows,
    postseason: offseasonRows.filter((recruit) => !recruit.inSeason && !recruit.transfer),
    transfers: offseasonRows.filter((recruit) => recruit.transfer),
  };
  const seasonRows = offseasonRows.length ? offseasonRows : inSeasonRows;
  const positionOptions = [...new Set(seasonRows.map((recruit) => recruit.positionName).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b));
  const starsOptions = [5, 4, 3, 2, 1].filter((count) => seasonRows.some((recruit) => recruit.stars === count));
  const committedRows = seasonRows.filter((recruit) => recruit.committed && recruit.committedTeamId != null);
  const committedTeamOptions = [...new Map(committedRows.map((recruit) => [String(recruit.committedTeamId), {
    id: String(recruit.committedTeamId),
    name: recruit.committedTeamName || `Team ${recruit.committedTeamId}`,
    conferenceId: recruit.committedConferenceId,
  }])).values()].sort((a, b) => a.name.localeCompare(b.name));
  const committedConferenceOptions = [...new Map(committedTeamOptions
    .filter((team) => team.conferenceId != null)
    .map((team) => [String(team.conferenceId), getConferenceName(team.conferenceId)]))]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const visibleCommittedTeamOptions = committedTeamOptions.filter((team) =>
    !committedConferenceFilter || String(team.conferenceId) === committedConferenceFilter
  );
  const rows = rowsByFilter[boardFilter].map((row, index) => ({ ...row, rank: index + 1 }));
  const recruitingFilteredRows = rows.filter((row) =>
    (!positionFilter || row.positionName === positionFilter)
    && (!starsFilter || String(row.stars) === starsFilter)
    && (!committedConferenceFilter || (row.committed && String(row.committedConferenceId) === committedConferenceFilter))
    && (!committedTeamFilter || (row.committed && String(row.committedTeamId) === committedTeamFilter))
  );
  const direction = sortDir === "desc" ? -1 : 1;
  const sortedRows = [...recruitingFilteredRows].sort((a, b) => {
    const first = recruitSortValue(a, sortKey);
    const second = recruitSortValue(b, sortKey);
    if (first == null && second == null) return 0;
    if (first == null) return 1;
    if (second == null) return -1;
    const primary = typeof first === "number" && typeof second === "number"
      ? first - second
      : String(first).localeCompare(String(second), undefined, { numeric: true, sensitivity: "base" });
    return primary * direction;
  });
  function clickSort(nextKey) {
    if (sortKey === nextKey) {
      setSortDir((current) => current === "asc" ? "desc" : "asc");
    } else {
      setSortKey(nextKey);
      setSortDir(["rank", "name", "position", "tendency", "hometown", "state", "interestedTeams", "stage", "commitment"].includes(nextKey) ? "asc" : "desc");
    }
    setPage(0);
  }
  const filtered = term ? sortedRows.filter((row) =>
    [row.name, row.positionName, row.city, row.state, row.transferFromName].some((value) => value?.toLowerCase().includes(term))
  ) : sortedRows;
  const start = page * PAGE_SIZE;
  const displayed = filtered.slice(start, start + PAGE_SIZE);
  const classConferenceOptions = [...new Set(classRankingRows.map((row) => row.conferenceId).filter((id) => id != null))]
    .sort((a, b) => getConferenceName(a).localeCompare(getConferenceName(b)))
    .map((id) => ({ id: String(id), name: getConferenceName(id) }));
  const visibleClassRows = classRankingRows.filter((row) =>
    !classConferenceFilter || String(row.conferenceId) === classConferenceFilter
  );
  const sortedClassRows = [...visibleClassRows].sort((a, b) => {
    const first = a[classSortKey];
    const second = b[classSortKey];
    const comparison = typeof first === "number" && typeof second === "number"
      ? first - second
      : String(first ?? "").localeCompare(String(second ?? ""), undefined, { numeric: true, sensitivity: "base" });
    return comparison * (classSortDir === "asc" ? 1 : -1);
  });
  function clickClassSort(nextKey) {
    if (classSortKey === nextKey) setClassSortDir((current) => current === "asc" ? "desc" : "asc");
    else {
      setClassSortKey(nextKey);
      setClassSortDir(nextKey === "rank" ? "asc" : "desc");
    }
  }

  function openTeamProspects(teamId) {
    setSelected(null);
    setActiveView("prospects");
    setBoardFilter("all");
    setPositionFilter("");
    setStarsFilter("");
    setCommittedConferenceFilter("");
    setCommittedTeamFilter(String(teamId));
    setSearch("");
    setPage(0);
  }

  return (
    <div className="recruitingPage">
      <PageHeader
        category="Personnel"
        context={classYear ? `${classYear} Class` : undefined}
        title="Recruiting"
      />
      <div className="playerStatsCategoryRow recruitingViewTabs" role="tablist" aria-label="Recruiting views">
        <button type="button" role="tab" aria-selected={activeView === "prospects"}
          className={`toggleBtn playerStatsCategoryBtn${activeView === "prospects" ? " active" : ""}`}
          onClick={() => setActiveView("prospects")}>Prospects</button>
        <button type="button" role="tab" aria-selected={activeView === "classRankings"}
          className={`toggleBtn playerStatsCategoryBtn${activeView === "classRankings" ? " active" : ""}`}
          onClick={() => setActiveView("classRankings")}>Class Rankings</button>
      </div>
      {classYears.length > 0 && (
        <div className="playerStatsFilters flexRowWrap">
          <select aria-label="Recruiting class year" value={classYear ?? ""} onChange={(event) => {
            selectClassYear(event.target.value);
            setBoardFilter("all");
            setPositionFilter("");
            setStarsFilter("");
            setCommittedConferenceFilter("");
            setCommittedTeamFilter("");
            setPage(0);
          }}>
            {classYears.map((year) => <option key={year} value={year}>{year} Class</option>)}
          </select>
          {activeView === "prospects" && <>
          <select aria-label="Recruiting board" value={boardFilter} onChange={(event) => {
            setBoardFilter(event.target.value);
            setPage(0);
          }}>
            <option value="all">All Prospects</option>
            <option value="in-season">In Season</option>
            <option value="postseason">Offseason</option>
            <option value="transfers">Transfers</option>
          </select>
          <select aria-label="Position" value={positionFilter} onChange={(event) => {
            setPositionFilter(event.target.value);
            setPage(0);
          }}>
            <option value="">All Positions</option>
            {positionOptions.map((position) => <option key={position} value={position}>{position}</option>)}
          </select>
          <select aria-label="Stars" value={starsFilter} onChange={(event) => {
            setStarsFilter(event.target.value);
            setPage(0);
          }}>
            <option value="">All Star Ratings</option>
            {starsOptions.map((count) => <option key={count} value={count}>{count} Star{count === 1 ? "" : "s"}</option>)}
          </select>
          <select aria-label="Committed conference" value={committedConferenceFilter} onChange={(event) => {
            setCommittedConferenceFilter(event.target.value);
            setCommittedTeamFilter("");
            setPage(0);
          }}>
            <option value="">All Committed Conferences</option>
            {committedConferenceOptions.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
          <select aria-label="Committed team" value={committedTeamFilter} onChange={(event) => {
            setCommittedTeamFilter(event.target.value);
            setPage(0);
          }}>
            <option value="">All Committed Teams</option>
            {visibleCommittedTeamOptions.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
          <input type="search" aria-label="Find recruits" placeholder="Find recruits" value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(0); }} />
          </>}
          {activeView === "classRankings" && <select aria-label="Conference" value={classConferenceFilter}
            onChange={(event) => setClassConferenceFilter(event.target.value)}>
            <option value="">All Conferences</option>
            {classConferenceOptions.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>}
        </div>
      )}
      {activeView === "classRankings" ? (
        error ? <p role="alert">{error}</p> : !data ? <p className="muted" role="status">Loading class rankings…</p>
          : !classRankingRows.length ? <p className="muted">Final rankings for the {classYear} Class are not available yet. Your selected class year has been kept.</p>
            : !sortedClassRows.length ? <p className="muted">No recruiting classes match this conference.</p> : (
              <ClassRankingsTable classSortKey={classSortKey} classSortDir={classSortDir}
                clickClassSort={clickClassSort} sortedClassRows={sortedClassRows} openTeamProspects={openTeamProspects} />
            )
      ) : error ? <p role="alert">{error}</p> : !dynastyId || (data && !inSeasonRows.length && !offseasonRows.length) ? (
        <p className="muted">{classYear ? `No recruiting data imported for the ${classYear} Class.` : "No recruiting data imported yet."} Use Refresh Dynasty to load your save.</p>
      ) : data && !offseason && !offseasonRows.length && (boardFilter === "postseason" || boardFilter === "transfers") ? (
        <p className="muted">Refresh Dynasty during offseason recruiting to load this board.</p>
      ) : !data ? <p className="muted" role="status">Loading recruits…</p> : !filtered.length ? (
        <p className="muted">{term ? "No recruits match your search." : "No recruits on this board."}</p>
      ) : (
        <>
          <ProspectsTable sortKey={sortKey} sortDir={sortDir} clickSort={clickSort}
            displayed={displayed} openProfile={setSelected} />
          <div className="recruitPagination">
            <span className="kicker" role="status">{start + 1}–{start + displayed.length} of {filtered.length} recruits</span>
            <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
            <button type="button" disabled={start + PAGE_SIZE >= filtered.length} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </>
      )}
      {selected && !routeDetailActive && <RecruitProfile dynastyId={dynastyId} recruit={selected}
        positionRatingMeans={data?.positionRatingMeans} onClose={() => setSelected(null)} />}
    </div>
  );
}
