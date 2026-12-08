import React, { useEffect, useMemo } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import AppLayout from "../../../src/app/AppLayout.jsx";
import PlayerStatsTable from "../../../src/features/players/PlayerStatsTable.jsx";
import { getPlayerStatsPageDefs } from "../../../src/domain/players/playerStatsUtils.js";
import { usePassingData } from "../../shared/use-passing-data.js";
import "../../../src/styles/index.css";
import "./original.css";

const noop = () => {};
function Baseline() {
  const view = usePassingData();
  const location = useMemo(() => ({ pathname: "/player-stats", search: "", state: null }), []);
  const dynasty = useMemo(() => ({
    activeDynasty: { id: "evaluation", name: "Air Force Falcons" }, otherDynasties: [], activeId: "evaluation", dynasties: [{ id: "evaluation", name: "Air Force Falcons" }], clearingStorage: false,
    openDynastyActions: noop, setShowNewDynasty: noop,
    source: { activeSource: null, dynastyRefresh: null, refreshDynasty: noop },
    maintenance: { openBackup: noop, setShowOptimizeModal: noop },
  }), []);
  const columns = useMemo(() => getPlayerStatsPageDefs("Passing"), []);
  const displayRows = useMemo(() => view.rows.map((row) => ({ ...row, position: row.positionCode, classYear: row.classYearCode, playerNameBase: row.playerName, playerSortName: row.playerSortName, jerseyNumber: row.jersey, playerUid: row.uid, seasonYear: 2026 })), [view.rows]);
  const sortIndicator = (key) => view.filters.sort !== key ? "" : view.filters.direction === "asc" ? " ↑" : " ↓";

  useEffect(() => {
    document.documentElement.dataset.theme = "dark";
    for (const link of document.querySelectorAll(".sideNav a")) {
      if (link.textContent.trim() === "Player Stats") link.setAttribute("aria-current", "page");
      else { link.setAttribute("aria-disabled", "true"); link.title = "Preview only: navigation is not connected"; link.tabIndex = -1; link.addEventListener("click", (event) => event.preventDefault()); }
    }
    for (const button of document.querySelectorAll(".sidebarActionStack button, .mobileHeader button")) {
      button.disabled = true;
      button.title = "Preview only: app actions are not connected";
    }
    const globalSearch = document.querySelector('input[aria-label="Search teams, coaches, or players"]');
    if (globalSearch) { globalSearch.disabled = true; globalSearch.title = "Preview only: global search is not connected"; }
    const headers = [...document.querySelectorAll(".playerStatsTable thead tr:last-child th")];
    const metadataHeaders = [
      ["playerName", (element) => element.classList.contains("playerStatsNameCol")],
      ["position", (element) => element.textContent.trim().startsWith("POS")],
      ["classYear", (element) => element.textContent.trim().startsWith("YR")],
      ["gp", (element) => element.textContent.trim().startsWith("G")],
    ];
    const sortableHeaders = [
      ...metadataHeaders.map(([key, find]) => [key, headers.find(find)]),
      ...columns.map((column) => [column.key, headers.find((element) => element.title === column.fullLabel)]),
    ];
    for (const [key, header] of sortableHeaders) {
      if (!header) continue;
      header.dataset.sortKey = key;
      header.tabIndex = 0;
      header.setAttribute("aria-label", `Sort by ${header.textContent.trim()}`);
      header.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") { event.preventDefault(); header.click(); }
      });
    }
  }, [columns]);

  const filterClass = "playerStatsFilters flexRowWrap";
  const searchState = useMemo(() => ({ searchQuery: "", setSearchQuery: noop, searchResults: [], searchLoading: false }), []);
  return <AppLayout location={location} pageLocation={location} backgroundLocation={null} navigate={noop} dynasty={dynasty} search={searchState} dialogs={null}>
    <main className="content original-production-baseline">
      <div className="hrow"><h2>NCAA Player Passing Stats 2026</h2><span className="muted">Preview only · fixture data</span></div>
      <div className="playerStatsCategoryRow"><button className="toggleBtn playerStatsCategoryBtn active" aria-current="page">Offense</button><button className="toggleBtn playerStatsCategoryBtn" disabled title="Preview only: this snapshot contains Passing data">Defense</button><button className="toggleBtn playerStatsCategoryBtn" disabled title="Preview only: this snapshot contains Passing data">Scoring</button><button className="toggleBtn playerStatsCategoryBtn" disabled title="Preview only: this snapshot contains Passing data">Special Teams</button></div>
      <div className="playerStatsControlRow flexRowWrap flexRowWrapReverse"><div className="playerStatsSubTabsRow"><div className="playerStatsSubTabs"><button className="toggleBtn playerStatsSubTabBtn active" aria-current="page">Passing</button><button className="toggleBtn playerStatsSubTabBtn" disabled title="Preview only: this snapshot contains Passing data">Rushing</button><button className="toggleBtn playerStatsSubTabBtn" disabled title="Preview only: this snapshot contains Passing data">Receiving</button></div><label className="toggleBtn qualifierToggleBtn"><input type="checkbox" aria-label="Qualified leaders only" checked={view.filters.qualifier} onChange={(event)=>view.update("qualifier",event.target.checked)}/>Q</label></div>
        <div className={filterClass}>
          <select aria-label="Season" value={view.filters.season} onChange={(event)=>view.update("season",event.target.value)}>{view.data.seasons.map((year)=><option key={year}>{year}</option>)}</select>
          <select aria-label="Conference" value={view.filters.conference} onChange={(event)=>{view.update("conference",event.target.value);view.update("team","All")}}><option value="All">All Conferences</option>{view.conferences.map((conference)=><option key={conference} value={conference}>{conference}</option>)}</select>
          <select aria-label="Team" value={view.filters.team} onChange={(event)=>{view.update("team",event.target.value);if(event.target.value!=="All")view.update("conference","All")}}><option value="All">All Teams</option>{view.teams.map((team)=><option key={team.id} value={team.id}>{team.name}</option>)}</select>
          <select aria-label="Position" value={view.filters.position} onChange={(event)=>view.update("position",event.target.value)}><option value="All">All Positions</option>{view.positions.map((position)=><option key={position} value={position}>{position}</option>)}</select>
          <input aria-label="Search player" placeholder="Search player" value={view.filters.search} onChange={(event)=>view.update("search",event.target.value)}/>
          <button type="button" className="toggleBtn" onClick={view.reset}>Reset</button>
        </div>
      </div>
      <PlayerStatsTable
        isReturnsTab={false} isDefenseTab={false} isScoringTab={false} isOffenseTab colsForTab={columns}
        clickSort={view.sortBy} sortIndicator={sortIndicator} isKickingTab={false} isPuntingTab={false}
        displayedRows={displayRows} rankLabels={displayRows.map((row)=>String(row.rank))} seasonYear={2026} tab="Passing"
        visibleCount={displayRows.length} tabRows={displayRows} setVisibleCount={noop}
      />
      <div className="muted">Showing {displayRows.length} of {view.data.meta.rowCount} · {view.filters.qualifier?"Passing qualifier applied (14 ATT / team game)":"Passing qualifier off"} · preview-only navigation and dynasty actions</div>
    </main>
  </AppLayout>;
}
createRoot(document.getElementById("root")).render(<MemoryRouter><Baseline/></MemoryRouter>);
