import { Link } from "react-router-dom";

const dynastyHomeItem = { key: "dynasty-home", label: "Dynasty Home", path: "/", icon: "home" };
const mySchoolItem = { key: "my-school", label: "My School", path: "/my-school", icon: "shield" };

export const navigationGroups = [
  {
    label: "Schedule",
    items: [
      { key: "schedule", label: "Schedule / Results", path: "/schedule", icon: "calendar" },
      {
        key: "standings",
        label: "Conference Standings",
        path: "/standings",
        icon: "chart",
        getHref: () => `/standings?conf=All&ts=${Date.now()}`,
      },
      { key: "coaches-poll", label: "Coaches Poll Rankings", path: "/coaches-poll", icon: "ranking" },
      { key: "postseason", label: "Postseason", path: "/postseason", icon: "trophy" },
    ],
  },
  {
    label: "Statistics",
    items: [
      { key: "player-stats", label: "Player Stats", path: "/player-stats", icon: "playerChart" },
      { key: "team-stats", label: "Team Stats", path: "/team-stats", icon: "teamChart" },
      { key: "player-records", label: "Player Records", path: "/player-records", icon: "trophy" },
      { key: "player-awards", label: "Player Awards", path: "/player-awards", icon: "award" },
    ],
  },
  {
    label: "Personnel",
    items: [
      { key: "teams", label: "Teams", path: "/teams", icon: "shield" },
      { key: "team-rosters", label: "Team Rosters", path: "/team-rosters", icon: "users" },
      { key: "coaches", label: "Coaches", path: "/coaches", icon: "user" },
      { key: "recruiting", label: "Recruiting", path: "/recruiting", icon: "target" },
    ],
  },
];

const iconShapes = {
  home: <><path d="m3 10 9-7 9 7v10H3zM9 20v-6h6v6" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 11h18" /></>,
  chart: <><path d="M4 19V5M4 19h17" /><path d="m7 15 4-4 3 2 6-7" /></>,
  ranking: <><path d="M8 6h13M8 12h13M8 18h13" /><path d="M3 6h.01M3 12h.01M3 18h.01" /></>,
  trophy: <><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" /><path d="M7 6H4v2a4 4 0 0 0 4 4M17 6h3v2a4 4 0 0 1-4 4" /></>,
  playerChart: <><path d="M3 3v18h18" /><path d="m7 14 4-4 4 3 6-7" /><circle cx="7" cy="7" r="2" /></>,
  teamChart: <><rect x="3" y="3" width="8" height="8" rx="1" /><rect x="13" y="3" width="8" height="5" rx="1" /><rect x="13" y="10" width="8" height="11" rx="1" /><rect x="3" y="13" width="8" height="8" rx="1" /></>,
  award: <><circle cx="12" cy="8" r="5" /><path d="m8.5 12-1 9 4.5-2 4.5 2-1-9M7 5H4v2a4 4 0 0 0 3 4M17 5h3v2a4 4 0 0 1-3 4" /></>,
  shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
  user: <><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></>,
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m16 16 5 5" /></>,
  refresh: <><path d="M20 11a8.1 8.1 0 0 0-15.5-2M4 4v5h5" /><path d="M4 13a8.1 8.1 0 0 0 15.5 2M20 20v-5h-5" /></>,
  settings: <><path d="M12.22 2h-.44a2 2 0 0 0-1.99 1.8l-.07.57a2 2 0 0 1-1 1.74l-.53.3a2 2 0 0 1-1.99 0l-.48-.29a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.48.29a2 2 0 0 1 1 1.73v.61a2 2 0 0 1-1 1.73l-.48.29a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.48-.29a2 2 0 0 1 1.99 0l.53.3a2 2 0 0 1 1 1.74l.07.57a2 2 0 0 0 1.99 1.8h.44a2 2 0 0 0 1.99-1.8l.07-.57a2 2 0 0 1 1-1.74l.53-.3a2 2 0 0 1 1.99 0l.48.29a2 2 0 0 0 2.73-.73l.22-.38a2 2 0 0 0-.73-2.73l-.48-.29a2 2 0 0 1-1-1.73v-.61a2 2 0 0 1 1-1.73l.48-.29a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.48.29a2 2 0 0 1-1.99 0l-.53-.3a2 2 0 0 1-1-1.74l-.07-.57A2 2 0 0 0 12.22 2z" /><circle cx="12" cy="12" r="3" /></>,
};

export function NavIcon({ name, className = "sideNavIcon" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {iconShapes[name]}
    </svg>
  );
}

function dynastyNavigationHref(path, pathname, search) {
  if (pathname !== "/" && pathname !== "/my-school") return path;
  const edition = new URLSearchParams(search);
  const season = edition.get("editionSeason");
  const week = edition.get("editionWeek");
  if (!season) return path;
  if (path === "/" || path === "/my-school") {
    const params = new URLSearchParams({ editionSeason: season });
    if (week) params.set("editionWeek", week);
    return `${path}?${params}`;
  }
  if (path === "/schedule") {
    const params = new URLSearchParams({ season });
    if (/^\d+$/.test(week ?? "")) params.set("week", week);
    return `${path}?${params}`;
  }
  return path;
}

function NavigationItem({ item, pathname, search, onNavigate, menuItem = false }) {
  const active = pathname === item.path;
  const href = item.getHref ? item.getHref() : dynastyNavigationHref(item.path, pathname, search);
  return (
    <Link
      key={item.key}
      to={href}
      className={active ? "active" : ""}
      aria-current={active ? "page" : undefined}
      role={menuItem ? "menuitem" : undefined}
      tabIndex={menuItem ? 0 : undefined}
      onClick={(event) => {
        if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) onNavigate?.();
      }}
      onKeyDown={menuItem ? (event) => {
        const links = [...event.currentTarget.parentElement.querySelectorAll("a[role='menuitem']")];
        const index = links.indexOf(event.currentTarget);
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          links[(index + (event.key === "ArrowDown" ? 1 : links.length - 1)) % links.length]?.focus();
        } else if (event.key === "Home" || event.key === "End") {
          event.preventDefault();
          links[event.key === "Home" ? 0 : links.length - 1]?.focus();
        }
      } : undefined}
      title={item.label}
    >
      <NavIcon name={item.icon} />
      <span>{item.label}</span>
    </Link>
  );
}

export default function NavigationLinks({ pathname, search }) {
  return (
    <nav className="sideNav" aria-label="Primary navigation">
      <div className="sideNavGroup">
        <NavigationItem item={dynastyHomeItem} pathname={pathname} search={search} />
        <NavigationItem item={mySchoolItem} pathname={pathname} search={search} />
      </div>
      {navigationGroups.map((group) => (
        <section className="sideNavGroup" key={group.label} aria-label={group.label}>
          <div className="sideNavGroupTitle">{group.label}</div>
          {group.items.map((item) => <NavigationItem key={item.key} item={item} pathname={pathname} search={search} />)}
        </section>
      ))}
    </nav>
  );
}

export function CompactNavigation({ pathname, search, openGroup, setOpenGroup }) {
  const buttonRefs = [];
  const menuRefs = [];
  return (
    <nav className="compactCategoryNav" aria-label="Primary navigation">
      <div className="compactNavShortcuts">
        {[dynastyHomeItem, mySchoolItem].map((item) => (
          <Link key={item.key} className="compactNavShortcut" to={dynastyNavigationHref(item.path, pathname, search)}
            aria-current={pathname === item.path ? "page" : undefined} aria-label={item.label} title={item.label}
            onClick={() => setOpenGroup(null)}>
            <NavIcon name={item.icon} className="compactActionIcon" />
          </Link>
        ))}
      </div>
      {navigationGroups.map((group, index) => {
        const expanded = openGroup === group.label;
        return (
          <div className="compactCategory" key={group.label}>
            <button
              ref={(element) => { buttonRefs[index] = element; }}
              className={`compactCategoryButton${expanded ? " isOpen" : ""}`}
              type="button"
              aria-expanded={expanded}
              aria-haspopup="menu"
              aria-controls={`compact-menu-${index}`}
              onClick={() => setOpenGroup(expanded ? null : group.label)}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  setOpenGroup(group.label);
                  requestAnimationFrame(() => menuRefs[index]?.querySelector("a")?.focus());
                }
                if (event.key === "ArrowLeft") buttonRefs[(index + 2) % 3]?.focus();
                if (event.key === "ArrowRight") buttonRefs[(index + 1) % 3]?.focus();
              }}
            >
              {group.label}<span className="compactCategoryChevron" aria-hidden="true" />
            </button>
            {expanded && (
              <div className="compactCategoryMenu sideNav" id={`compact-menu-${index}`} role="menu" ref={(element) => { menuRefs[index] = element; }}>
                {group.items.map((item) => <NavigationItem key={item.key} item={item} pathname={pathname} search={search} menuItem onNavigate={() => setOpenGroup(null)} />)}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}
