export default function PassingControls({ view, style = "" }) {
  const { data, filters, update, sortBy, reset, teams, conferences, rows } = view;
  return <>
    <div className={`pe-categories ${style}`} aria-label="Player statistics categories">
      <button className="selected" aria-current="page">Offense</button><button disabled title="Preview only">Defense</button>
      <button disabled title="Preview only">Scoring</button><button disabled title="Preview only">Special Teams</button>
    </div>
    <div className="pe-subtabs"><button className="selected">Passing</button><button disabled title="Preview only">Rushing</button><button disabled title="Preview only">Receiving</button></div>
    <div className={`pe-filters ${style}`}>
      <label>Season<select aria-label="Season" value={filters.season} onChange={(event) => update("season", event.target.value)}>{data.seasons.map((year) => <option key={year}>{year}</option>)}</select></label>
      <label>Conference<select aria-label="Conference" value={filters.conference} onChange={(event) => { update("conference", event.target.value); update("team", "All"); }}><option>All</option>{conferences.map((conference) => <option key={conference}>{conference}</option>)}</select></label>
      <label>Team<select aria-label="Team" value={filters.team} onChange={(event) => update("team", event.target.value)}><option value="All">All</option>{teams.map((team) => <option value={team.id} key={team.id}>{team.name}</option>)}</select></label>
      <label className="pe-search">Search<input aria-label="Search player" placeholder="Search players…" value={filters.search} onChange={(event) => update("search", event.target.value)} /></label>
      <button className="pe-reset" onClick={reset}>Reset</button>
    </div>
    <div className="pe-result-note">{rows.length} players <span>·</span> {data.meta.season} season <span>·</span> Fixture snapshot</div>
  </>;
}
