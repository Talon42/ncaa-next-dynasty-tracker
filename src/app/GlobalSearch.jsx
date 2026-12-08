export default function GlobalSearch({ search, navigate, backgroundLocation, pageLocation }) {
  const { searchQuery, setSearchQuery, searchResults, searchLoading } = search;
  return (
    <div className="sideSection">
      <div className="sideTitle" style={{ marginBottom: 8 }}>
        Search
      </div>
      <input
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        placeholder="Search teams, coaches, or players..."
        style={{ width: "100%" }}
        aria-label="Search teams, coaches, or players"
      />
      {searchQuery.trim().length >= 2 ? (
        <div className="sideNav" style={{ marginTop: 10 }}>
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
