import React, { useEffect } from "react";
import { createRoot } from "react-dom/client";
import "../../../src/styles/index.css";
import "./original.css";
import PassingControls from "../../shared/PassingControls.jsx";
import { usePassingData } from "../../shared/use-passing-data.js";

function App() {
  const view = usePassingData();
  useEffect(() => { document.documentElement.dataset.theme = new URLSearchParams(location.search).get("theme") || "light"; }, []);
  return <div className="original">
    <aside className="original-side"><div className="original-brand"><b>N</b><span>Dynasty Tracker</span></div><button className="original-dynasty">Air Force Falcons <small>⌄</small></button><div className="original-nav-label">DYNASTY</div>{["Schedule", "Team", "Player Stats", "Team Stats", "Recruiting", "Awards", "Coaches"].map((item) => <button key={item} className={`original-nav ${item === "Player Stats" ? "active" : ""}`} disabled={item !== "Player Stats"}><span>◦</span>{item}</button>)}<div className="original-nav-label">SEARCH</div><button className="original-nav" disabled><span>⌕</span>Search players & teams</button><div className="original-side-bottom">2026 DYNASTY <span>Week 6</span></div></aside>
    <main className="original-main"><div className="original-top"><button>☰</button><span>Air Force Falcons</span><button className="original-more">•••</button></div><div className="original-content"><div className="original-breadcrumb">Player Stats <span>/</span> Passing</div><div className="hrow"><h2>All Player Passing Stats 2026</h2></div><PassingControls view={view} />
      <div className="tableWrap statsTableWrap"><table className="table statsTable playerStatsTable offenseStatsTable"><thead><tr><th>RNK</th><th>#</th><th>NAME</th><th>POS</th><th>YR</th><th>G</th>{view.data.meta.columns.map((column) => <th key={column.key} onClick={() => view.sortBy(column.key)} title={column.fullLabel}>{column.label}{view.filters.sort === column.key ? (view.filters.direction === "asc" ? " ↑" : " ↓") : ""}</th>)}</tr></thead><tbody>{view.rows.map((row) => <tr key={row.uid}><td className="centerCol">{row.rank}</td><td>{row.jersey ? `#${row.jersey}` : ""}</td><td className="playerStatsNameCol"><span className="original-player">{row.logo&&<img src={row.logo} alt="" title={row.teamName}/>}{row.playerName}<small>{row.teamAbbr}</small></span></td><td className="centerCol">{row.position}</td><td className="centerCol">{row.classYear}</td><td className="centerCol">{row.gp || ""}</td>{view.data.meta.columns.map((column) => <td key={column.key} onClick={() => view.sortBy(column.key)}>{row.values[column.key]}</td>)}</tr>)}</tbody></table></div><div className="original-count">Showing {view.rows.length} players</div></div></main>
  </div>;
}
createRoot(document.getElementById("root")).render(<App />);
