export default function PassingControls({ view, style = "" }) {
  const { data, filters, update, reset, teams, conferences, positions, rows } = view;
  return <>
    <div className={`pe-categories ${style}`} aria-label="Player statistics categories">
      <button className="selected" aria-current="page">Offense</button><button disabled title="Preview only: this evaluation snapshot contains passing rows">Defense</button>
      <button disabled title="Preview only: this evaluation snapshot contains passing rows">Scoring</button><button disabled title="Preview only: this evaluation snapshot contains passing rows">Special Teams</button>
    </div>
    <div className="pe-subtabs" aria-label="Offense statistics tabs"><button className="selected" aria-current="page">Passing</button><button disabled title="Preview only: this evaluation snapshot contains passing rows">Rushing</button><button disabled title="Preview only: this evaluation snapshot contains passing rows">Receiving</button></div>
    <div className={`pe-filters ${style}`}>
      <label>Season<select aria-label="Season" value={filters.season} onChange={(event) => update("season", event.target.value)}>{data.seasons.map((year) => <option key={year}>{year}</option>)}</select></label>
      <label>Conference<select aria-label="Conference" value={filters.conference} onChange={(event) => { update("conference", event.target.value); update("team", "All"); }}><option>All</option>{conferences.map((conference) => <option key={conference}>{conference}</option>)}</select></label>
      <label>Team<select aria-label="Team" value={filters.team} onChange={(event) => { update("team", event.target.value); if (event.target.value !== "All") update("conference", "All"); }}><option value="All">All teams</option>{teams.map((team) => <option value={team.id} key={team.id}>{team.name}</option>)}</select></label>
      <label>Position<select aria-label="Position" value={filters.position} onChange={(event) => update("position", event.target.value)}><option>All</option>{positions.map((position) => <option key={position}>{position}</option>)}</select></label>
      <label className="pe-search">Player<input aria-label="Search player" placeholder="Name or PGID" value={filters.search} onChange={(event) => update("search", event.target.value)} /></label>
      <label className="pe-qualifier" title="Passing qualifier: 14 pass attempts per completed team game"><input aria-label="Qualified leaders only" type="checkbox" checked={filters.qualifier} onChange={(event) => update("qualifier", event.target.checked)} />Qualified</label>
      <button type="button" className="pe-reset" onClick={reset}>Reset</button>
    </div>
    <div className="pe-result-note">{rows.length} players <span>·</span> {data.meta.season} season <span>·</span> Fixture snapshot <span>·</span> Read-only preview</div>
  </>;
}
