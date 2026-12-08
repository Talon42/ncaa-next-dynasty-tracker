const pages = [
  { key: "player-awards", label: "Player Awards", title: "Player Awards", path: "/player-awards" },
  { key: "coaches-poll", label: "Coaches Poll Rankings", title: "Coaches Poll Rankings", path: "/coaches-poll" },
  { key: "coaches", label: "Coaches", title: "Coaches", path: "/coaches" },
  {
    key: "standings",
    label: "Conference Standings",
    title: "Conference Standings",
    path: "/standings",
    getHref: () => `/standings?conf=All&ts=${Date.now()}`,
  },
  { key: "postseason", label: "Postseason", title: "Postseason", path: "/postseason" },
  { key: "schedule", label: "Schedule / Results", title: "Schedule / Results", path: "/" },
  { key: "team-stats", label: "Team Stats", title: "Team Stats", path: "/team-stats" },
  { key: "player-stats", label: "Player Stats", title: "Player Stats", path: "/player-stats" },
  { key: "team-rosters", label: "Team Rosters", title: "Team Rosters", path: "/team-rosters" },
  { key: "recruiting", label: "Recruiting", title: "Recruiting", path: "/recruiting" },
  { key: "teams", label: "Teams", title: "Teams", path: "/teams" },
].sort((a, b) => a.label.localeCompare(b.label));

export default function NavigationLinks({ pathname, navigate }) {
  return (
    <div className="sideNav">
      {pages.map((item) => (
        <a
          key={item.key}
          href="#"
          className={pathname === item.path ? "active" : ""}
          onClick={(event) => {
            event.preventDefault();
            navigate(item.getHref ? item.getHref() : item.path);
          }}
          title={item.title}
        >
          <span>{item.label}</span>
        </a>
      ))}
    </div>
  );
}
