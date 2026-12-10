import { useEffect, useRef, useState } from "react";
import GlobalSearch from "./GlobalSearch";
import NavigationLinks, { CompactNavigation, NavIcon } from "./NavigationLinks";
import DynastyStatusCard from "./DynastyStatusCard";
import TableScrollEnhancer from "../components/tables/TableScrollEnhancer";

function DynastyActions({ dynasty }) {
  const { activeDynasty, setShowDynastyManager, source } = dynasty;
  const { activeSource, dynastyRefresh, refreshDynasty } = source;
  return (
    <section className="sideSection dynastyActions" aria-label="Dynasty">
      <div className="sideTitle">Dynasty</div>
      <div className="sidebarActionStack">
        {activeDynasty && <button className="primary" onClick={() => refreshDynasty()}
          disabled={!activeSource || Boolean(dynastyRefresh)}>Refresh Dynasty</button>}
        <button className="sidebarBtn" onClick={() => setShowDynastyManager(true)}>Manage Dynasties</button>
      </div>
    </section>
  );
}

function CompactToolbar({ dynasty, pathname, navigate, search, backgroundLocation, pageLocation, location }) {
  const [openPanel, setOpenPanel] = useState(null);
  const toolbarRef = useRef(null);
  const searchButtonRef = useRef(null);
  const { activeDynasty, setShowDynastyManager, source } = dynasty;
  const { activeSource, dynastyRefresh, refreshDynasty } = source;

  useEffect(() => { setOpenPanel(null); }, [location.pathname, location.search]);
  useEffect(() => {
    const onPointerDown = (event) => {
      if (!toolbarRef.current?.contains(event.target)) setOpenPanel(null);
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape" && openPanel) {
        event.preventDefault();
        if (openPanel !== "search") document.querySelector(".compactCategoryButton[aria-expanded='true']")?.focus();
        setOpenPanel(null);
        if (openPanel === "search") searchButtonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openPanel]);

  return (
    <header className="mobileHeader" ref={toolbarRef}>
      <div className="container mobileHeaderBar">
        <div className="mobileTitle" aria-label="NCAA Next Dynasty Tracker"><span>NCAA Next</span><span>Dynasty Tracker</span></div>
        <CompactNavigation pathname={pathname} navigate={navigate}
          openGroup={openPanel === "search" ? null : openPanel}
          setOpenGroup={(group) => setOpenPanel(group)} />
        <div className="compactSearch">
          <button ref={searchButtonRef} className="compactIconButton" type="button" aria-label="Open global search"
            aria-expanded={openPanel === "search"} title="Search" onClick={() => setOpenPanel(openPanel === "search" ? null : "search")}>
            <NavIcon name="search" className="compactActionIcon" />
          </button>
          {openPanel === "search" && (
            <div className="compactSearchPopover">
              <GlobalSearch search={search} navigate={(href, options) => { navigate(href, options); setOpenPanel(null); }}
                backgroundLocation={backgroundLocation} pageLocation={pageLocation} />
            </div>
          )}
        </div>
        <div className="compactToolbarDivider" aria-hidden="true" />
        <DynastyStatusCard dynasty={activeDynasty} compact presentation="toolbar" />
        <div className="compactToolbarActions">
          {activeDynasty && <button className="compactIconButton" type="button" aria-label="Refresh Dynasty" title="Refresh Dynasty"
            onClick={() => refreshDynasty()} disabled={!activeSource || Boolean(dynastyRefresh)}>
            <NavIcon name="refresh" className="compactActionIcon" />
          </button>}
          <button className="compactIconButton" type="button" aria-label="Manage Dynasties" title="Manage Dynasties"
            onClick={() => setShowDynastyManager(true)}>
            <NavIcon name="settings" className="compactActionIcon" />
          </button>
        </div>
      </div>
    </header>
  );
}

function Sidebar({ dynasty, pathname, navigate, search }) {
  return (
    <aside className="sidebar">
      <div className="brandRow"><h1>NCAA Next Dynasty Tracker</h1></div>
      <DynastyStatusCard dynasty={dynasty.activeDynasty} />
      <NavigationLinks pathname={pathname} navigate={navigate} />
      {search}
      <DynastyActions dynasty={dynasty} />
    </aside>
  );
}

export default function AppLayout({ location, pageLocation, backgroundLocation, navigate, dynasty, search, children, dialogs }) {
  return (
    <div className="shell">
      <TableScrollEnhancer />
      <CompactToolbar dynasty={dynasty} pathname={pageLocation.pathname} navigate={navigate} search={search}
        backgroundLocation={backgroundLocation} pageLocation={pageLocation} location={location} />
      {!dynasty.clearingStorage && <div className="container"><div className="shellGrid">
        <Sidebar dynasty={dynasty} pathname={pageLocation.pathname} navigate={navigate}
          search={<GlobalSearch search={search} navigate={navigate} backgroundLocation={backgroundLocation} pageLocation={pageLocation} />} />
        {children}
      </div></div>}
      {dialogs}
    </div>
  );
}
