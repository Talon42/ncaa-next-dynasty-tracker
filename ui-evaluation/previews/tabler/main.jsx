import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { IconAward, IconCalendar, IconChartBar, IconHome, IconMenu2, IconSearch, IconShield, IconUser, IconUsers } from "@tabler/icons-react";
import "@tabler/core/dist/css/tabler.min.css";
import "@fontsource-variable/inter";
import "./tabler.css";
import { displayStat } from "../../shared/display-stat.js";
import { usePassingData } from "../../shared/use-passing-data.js";

const links = [[IconHome,"Overview"],[IconCalendar,"Schedule"],[IconShield,"Team"],[IconUser,"Player Stats"],[IconChartBar,"Team Stats"],[IconUsers,"Recruiting"],[IconAward,"Awards"]];

function Filter({ label, value, onChange, options, ariaLabel }) {
  return <label className="form-label mb-0">{label}<select className="form-select mt-1" aria-label={ariaLabel} value={value} onChange={onChange}>{options.map(([optionValue, text]) => <option key={optionValue} value={optionValue}>{text}</option>)}</select></label>;
}

function App() {
  const view = usePassingData();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  useEffect(() => { document.documentElement.dataset.bsTheme = new URLSearchParams(location.search).get("theme") || "light"; }, []);
  return <div className="page tb-page">
    <aside className={`navbar navbar-vertical navbar-expand-lg tb-sidebar${sidebarOpen ? " is-open" : ""}`}>
      <div className="container-fluid flex-column align-items-stretch">
        <h1 className="navbar-brand navbar-brand-autodark"><a href="#" onClick={(event) => event.preventDefault()}><span className="avatar avatar-sm bg-blue text-white me-2">N</span>NCAA Next</a></h1>
        <div className="navbar-nav flex-column w-100">
          <div className="nav-item"><span className="nav-link disabled">DYNASTY</span></div>
          {links.map(([Icon, label]) => <div className="nav-item" key={label}><button type="button" disabled={label !== "Player Stats"} title={label !== "Player Stats" ? "Preview only" : undefined} className={`nav-link w-100 text-start${label === "Player Stats" ? " active" : ""}`}><span className="nav-link-icon d-md-none d-lg-inline-block"><Icon size={18}/></span><span className="nav-link-title">{label}</span></button></div>)}
          <div className="nav-item mt-3"><span className="nav-link disabled">SEARCH</span></div>
          <div className="nav-item"><button disabled className="nav-link w-100 text-start"><IconSearch size={18} className="me-2"/>Find player</button></div>
        </div>
        <div className="mt-auto pt-3 border-top"><div className="d-flex align-items-center"><span className="avatar avatar-sm rounded-circle bg-blue-lt me-2">AF</span><div><div className="fw-medium">Air Force Falcons</div><div className="text-secondary small">2026 Dynasty</div></div></div></div>
      </div>
    </aside>
    <div className="page-wrapper">
      <header className="navbar navbar-expand-md d-print-none tb-header"><div className="container-fluid"><button type="button" className="navbar-toggler" aria-label="Toggle navigation" aria-expanded={sidebarOpen} onClick={() => setSidebarOpen((open) => !open)}><IconMenu2 size={18}/></button><div className="navbar-nav flex-row order-md-last"><span className="nav-link px-2">2026 Dynasty</span><span className="avatar avatar-sm rounded-circle bg-blue-lt">AF</span></div><div className="navbar-nav"><span className="nav-link">Player Stats <span className="text-secondary mx-2">/</span><b>Passing</b></span></div></div></header>
      <div className="page-header d-print-none"><div className="container-xl"><div className="row g-2 align-items-center"><div className="col"><div className="page-pretitle">2026 Season · NCAA</div><h2 className="page-title">Player Passing Stats</h2><div className="text-secondary mt-1">Passing leaders across the dynasty</div></div><div className="col-auto"><button type="button" className="btn btn-outline-secondary" disabled title="Preview only">Export</button></div></div></div></div>
      <div className="page-body"><div className="container-xl">
        <section className="card">
          <div className="card-header"><div><h3 className="card-title">Passing statistics</h3><div className="text-secondary">{view.rows.length} qualified rows available</div></div><span className="badge bg-blue-lt ms-auto">READ-ONLY PREVIEW</span></div>
          <div className="tb-categories"><button type="button" className="btn btn-sm btn-primary" aria-current="page">Offense</button><button type="button" className="btn btn-sm btn-outline-secondary" disabled title="Preview only: this snapshot contains Passing data">Defense</button><button type="button" className="btn btn-sm btn-outline-secondary" disabled title="Preview only: this snapshot contains Passing data">Scoring</button><button type="button" className="btn btn-sm btn-outline-secondary" disabled title="Preview only: this snapshot contains Passing data">Special Teams</button><span className="text-secondary ms-2">Passing</span></div>
          <div className="tb-filter-row">
            <Filter label="Season" ariaLabel="Season" value={view.filters.season} onChange={(e) => view.update("season", e.target.value)} options={view.data.seasons.map((year) => [String(year), String(year)])}/>
            <Filter label="Conference" ariaLabel="Conference" value={view.filters.conference} onChange={(e) => { view.update("conference",e.target.value); view.update("team","All"); }} options={[["All","All conferences"],...view.conferences.map((c) => [c,c])]}/>
            <Filter label="Team" ariaLabel="Team" value={view.filters.team} onChange={(e) => { view.update("team",e.target.value); if(e.target.value !== "All") view.update("conference","All"); }} options={[["All","All teams"],...view.teams.map((team) => [team.id,team.name])]}/>
            <Filter label="Position" ariaLabel="Position" value={view.filters.position} onChange={(e) => view.update("position",e.target.value)} options={[["All","All positions"],...view.positions.map((position) => [position,position])]}/>
            <label className="form-label flex-fill">Player search<input className="form-control mt-1" aria-label="Search player" placeholder="Name or PGID" value={view.filters.search} onChange={(e)=>view.update("search",e.target.value)}/></label>
            <label className="form-check mb-2"><input className="form-check-input" type="checkbox" aria-label="Qualified leaders only" checked={view.filters.qualifier} onChange={(e)=>view.update("qualifier",e.target.checked)}/><span className="form-check-label" title="Passing qualifier: 14 pass attempts per completed team game">Qualified</span></label>
            <button type="button" className="btn btn-outline-secondary mb-1" onClick={view.reset}>Reset</button>
          </div>
          <div className="table-responsive"><table className="table table-vcenter table-hover card-table tb-table"><thead><tr><th>RNK</th><th>#</th><th>PLAYER</th><th>POS</th><th>YR</th><th>G</th>{view.columns.map((column) => <th key={column.key}><button type="button" className="tb-sort" data-sort-key={column.key} title={column.fullLabel} onClick={()=>view.sortBy(column.key)}>{column.label}{view.filters.sort===column.key?(view.filters.direction==="asc"?" ↑":" ↓"):""}</button></th>)}</tr></thead><tbody>{view.rows.map((row) => <tr key={row.uid}><td className="text-secondary">{row.rank}</td><td className="text-secondary">{row.jersey == null ? "" : `#${row.jersey}`}</td><td><div className="d-flex align-items-center tb-player"><img src={row.logo || undefined} alt="" className="avatar avatar-sm rounded-circle tb-logo"/><span className="text-truncate"><strong>{row.playerName}</strong><small>{row.teamName}</small></span></div></td><td>{row.position}</td><td>{row.classYear}</td><td>{displayStat(row.gp)}</td>{view.columns.map((column) => <td className="text-end font-monospace" key={column.key}>{displayStat(row.values[column.key])}</td>)}</tr>)}</tbody></table></div>
          <div className="card-footer text-secondary d-flex justify-content-between">Showing {view.rows.length} of {view.data.meta.rowCount} players <span>{view.filters.qualifier ? "14 ATT / team game" : "Passing qualifier off"}</span></div>
        </section>
      </div></div>
    </div>
  </div>;
}
createRoot(document.getElementById("root")).render(<App/>);
