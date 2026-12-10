import { useEffect, useState } from "react";
import GlobalSearch from "./GlobalSearch";
import NavigationLinks from "./NavigationLinks";
import DynastyStatusCard from "./DynastyStatusCard";
import TableScrollEnhancer from "../components/tables/TableScrollEnhancer";

function DynastyActions({ dynasty, onClose = () => {} }) {
  const { activeDynasty, setShowDynastyManager, source } = dynasty;
  const { activeSource, dynastyRefresh, refreshDynasty } = source;
  return (
    <section className="sideSection dynastyActions" aria-label="Dynasty">
      <div className="sideTitle">Dynasty</div>
      <div className="sidebarActionStack">
        {activeDynasty && <button className="primary" onClick={() => { refreshDynasty(); onClose(); }}
          disabled={!activeSource || Boolean(dynastyRefresh)}>Refresh Dynasty</button>}
        <button className="sidebarBtn" onClick={() => { setShowDynastyManager(true); onClose(); }}>Manage Dynasties</button>
      </div>
    </section>
  );
}

function MobileHeader({ dynasty, pathname, navigate, search, backgroundLocation, pageLocation,
  drawerOpen, setDrawerOpen }) {
  return (
    <div className="mobileHeader">
      <div className="container mobileHeaderBar">
        <div className="mobileBrandGroup">
          <button className="headerHamburger" onClick={() => setDrawerOpen(true)} aria-label="Open navigation" title="Open navigation">
            <span /><span /><span />
          </button>
          <div className="mobileTitle">NCAA Next Dynasty Tracker</div>
        </div>
        <div className="mobileStatusWrap"><DynastyStatusCard dynasty={dynasty.activeDynasty} compact /></div>
        <div className="mobileDynastyActions" aria-label="Dynasty actions">
          {dynasty.activeDynasty && <button className="primary" onClick={dynasty.source.refreshDynasty}
            aria-label="Refresh Dynasty" title="Refresh Dynasty"
            disabled={!dynasty.source.activeSource || Boolean(dynasty.source.dynastyRefresh)}><span className="mobileActionLong">Refresh Dynasty</span><span className="mobileActionShort">Refresh</span></button>}
          <button className="sidebarBtn" onClick={() => dynasty.setShowDynastyManager(true)}
            aria-label="Manage Dynasties" title="Manage Dynasties"><span className="mobileActionLong">Manage Dynasties</span><span className="mobileActionShort">Manage</span></button>
        </div>
      </div>
      {drawerOpen ? (
        <div className="mobileDrawerOverlay" onClick={() => setDrawerOpen(false)} role="presentation">
          <aside className="mobileDrawer" onClick={(event) => event.stopPropagation()}>
            <div className="mobileDrawerHeader">
              <div className="mobileDrawerTitle">Navigation</div>
              <button className="headerHamburger isClose" onClick={() => setDrawerOpen(false)} aria-label="Close navigation"><span /><span /></button>
            </div>
            <NavigationLinks pathname={pathname} navigate={navigate} />
            <GlobalSearch search={search} navigate={navigate} backgroundLocation={backgroundLocation} pageLocation={pageLocation} />
            <DynastyActions dynasty={dynasty} onClose={() => setDrawerOpen(false)} />
          </aside>
        </div>
      ) : null}
    </div>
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
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  useEffect(() => { setMobileDrawerOpen(false); }, [location.pathname, location.search]);
  useEffect(() => {
    if (typeof document === "undefined") return undefined;
    const className = "mobile-drawer-open";
    if (mobileDrawerOpen) document.body.classList.add(className);
    else document.body.classList.remove(className);
    return () => document.body.classList.remove(className);
  }, [mobileDrawerOpen]);

  function navigateFromMenu(href, options) {
    navigate(href, options);
    setMobileDrawerOpen(false);
  }

  return (
    <div className="shell">
      <TableScrollEnhancer />
      <MobileHeader dynasty={dynasty} pathname={pageLocation.pathname} navigate={navigateFromMenu} search={search}
        backgroundLocation={backgroundLocation} pageLocation={pageLocation} drawerOpen={mobileDrawerOpen} setDrawerOpen={setMobileDrawerOpen} />
      {!dynasty.clearingStorage && <div className="container"><div className="shellGrid">
        <Sidebar dynasty={dynasty} pathname={pageLocation.pathname} navigate={navigateFromMenu}
          search={<GlobalSearch search={search} navigate={navigate} backgroundLocation={backgroundLocation} pageLocation={pageLocation} />} />
        {children}
      </div></div>}
      {dialogs}
    </div>
  );
}
