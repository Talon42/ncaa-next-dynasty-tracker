import { NavIcon } from "./NavigationLinks";

export default function GlobalSearch({ search, navigate, backgroundLocation, pageLocation, presentation = "sidebar" }) {
  const { searchQuery, setSearchQuery, searchResults, searchLoading } = search;
  const inline = presentation === "inline";
  return (
    <div className={inline ? "compactGlobalSearch" : "sideSection"}>
      {!inline && <div className="sideTitle" style={{ marginBottom: 8 }}>Search</div>}
      {inline && <NavIcon name="search" className="compactActionIcon compactSearchIcon" />}
      <input
        className={inline ? "compactGlobalSearchInput" : undefined}
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        placeholder="Search teams, coaches, or players..."
        style={{ width: "100%" }}
        aria-label="Search teams, coaches, or players"
      />
      {searchQuery.trim().length >= 2 ? (
        <div className={inline ? "sideNav compactGlobalSearchResults" : "sideNav"} style={inline ? undefined : { marginTop: 10 }}>
          {searchLoading ? (
            <span className="kicker">Searching...</span>
          ) : searchResults.length ? (
            searchResults.map((r) => (
              <a
                key={`${r.type}-${r.href}`}
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  const isProfile = r.type === "Player" || r.type === "Coach";
                  navigate(r.href, isProfile && !backgroundLocation ? { state: { backgroundLocation: pageLocation } } : undefined);
                }}
                title={`${r.type}: ${r.label}`}
              >
                <span>{r.label}</span>
                <span className="badge">{r.type}</span>
              </a>
            ))
          ) : (
            <span className="kicker">No matches.</span>
          )}
        </div>
      ) : null}
    </div>
  );
}
