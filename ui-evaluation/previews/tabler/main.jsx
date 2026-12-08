import React, { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { IconAward, IconCalendar, IconChartBar, IconHome, IconSearch, IconShield, IconUser, IconUsers } from "@tabler/icons-react";
import "bootstrap/dist/css/bootstrap.min.css";
import "./tabler.css";
import PassingControls from "../../shared/PassingControls.jsx";
import { displayStat } from "../../shared/display-stat.js";
import { usePassingData } from "../../shared/use-passing-data.js";

const links = [[IconHome,"Overview"],[IconCalendar,"Schedule"],[IconShield,"Team"],[IconUser,"Player Stats"],[IconChartBar,"Team Stats"],[IconUsers,"Recruiting"],[IconAward,"Awards"],[IconUser,"Coaches"]];

function App() {
  const view = usePassingData();
  useEffect(() => { document.documentElement.dataset.theme = new URLSearchParams(location.search).get("theme") || "light"; }, []);
  return <div className="tabler-app tabler">
    <aside className="tb-sidebar">
      <a className="tb-brand"><span className="tb-logo">N</span>NCAA Next</a>
      <div className="tb-caption">DYNASTY</div>
      {links.map(([Icon, label]) => <button disabled={label !== "Player Stats"} className={label === "Player Stats" ? "active" : ""} key={label}><Icon size={17} stroke={1.8}/>{label}{label === "Player Stats" && <b>&gt;</b>}</button>)}
      <div className="tb-caption">SEARCH</div><button disabled><IconSearch size={17}/>Find player</button>
      <div className="tb-team"><span className="tb-avatar">AF</span><span>Air Force Falcons<small>2026 Dynasty</small></span><i>...</i></div>
    </aside>
    <section className="tb-body">
      <header><button className="tb-menu" aria-label="Menu"><IconChartBar size={18}/></button><div className="tb-crumb">Home <span>/</span> Players <span>/</span> <b>Player Stats</b></div><button className="tb-avatar">AF</button></header>
      <main className="container-fluid tb-content">
        <div className="tb-heading"><div><div className="tb-eyebrow">AIR FORCE FALCONS / 2026 SEASON</div><h1>Player Statistics</h1><p>Passing leaders across the dynasty.</p></div><button className="btn btn-primary tb-export" disabled title="Preview only">Export data</button></div>
        <div className="tb-card">
          <div className="tb-card-top"><div><strong>Passing</strong><small>Player passing statistics</small></div><span className="tb-record">{view.rows.length} PLAYERS</span></div>
          <PassingControls view={view}/>
          <div className="table-responsive"><table className="table table-vcenter tb-table"><thead><tr><th>RANK</th><th>PLAYER</th><th>POS</th><th>CLASS</th><th>GP</th>{view.data.meta.columns.map((column) => <th key={column.key} onClick={() => view.sortBy(column.key)}>{column.label}{view.filters.sort === column.key ? (view.filters.direction === "asc" ? " (ASC)" : " (DESC)") : ""}</th>)}</tr></thead><tbody>{view.rows.map((row) => <tr key={row.uid}><td className="tb-rank">{String(row.rank).padStart(2,"0")}</td><td><div className="tb-player">{row.logo&&<img className="tb-mini" src={row.logo} alt=""/>}<span>{row.playerName}<small>{row.teamName}</small></span></div></td><td><span className="tb-position">{row.position}</span></td><td>{row.classYear}</td><td>{row.gp || "-"}</td>{view.data.meta.columns.map((column) => <td key={column.key} onClick={() => view.sortBy(column.key)}>{displayStat(row.values[column.key])}</td>)}</tr>)}</tbody></table></div>
          <footer>Showing <b>{view.rows.length}</b> of {view.data.meta.rowCount} players <span>Season data | NCAA Next</span></footer>
        </div>
      </main>
    </section>
  </div>;
}

createRoot(document.getElementById("root")).render(<App/>);
