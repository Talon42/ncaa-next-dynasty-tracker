import { useEffect, useState } from "react";
import GlobalSearch from "./GlobalSearch";
import NavigationLinks from "./NavigationLinks";

function DynastyManagement({ dynasty, dynastyOpen, setDynastyOpen, id, onClose = () => {}, showRefresh = true }) {
  const { activeDynasty, otherDynasties, activeId, dynasties, openDynastyActions, setShowNewDynasty, source, maintenance } = dynasty;
  const { activeSource, dynastyRefresh, refreshDynasty } = source;
  const contentId = `${id}-content`;

  return (
    <section className="sideSection dynastyManagement" aria-labelledby={`${id}-title`}>
      <div className="sideTitleRow">
        <button
          id={`${id}-title`}
          className="manageDynastiesToggle"
          type="button"
          aria-expanded={dynastyOpen}
          aria-controls={contentId}
          onClick={() => setDynastyOpen((open) => !open)}
        >
          Manage Dynasties
        </button>
        <span className="manageDynastiesChevron" aria-hidden="true">{dynastyOpen ? "−" : "+"}</span>
      </div>

      <div id={contentId} hidden={!dynastyOpen}>
        <div className="sideTitle dynastyCurrentLabel">Active Dynasty</div>
        <div className="sideNav dynastyList">
          {activeDynasty ? (
            <a
              href="#"
              className="active dynastyActiveItem"
              onClick={(event) => {
                event.preventDefault();
                openDynastyActions(activeDynasty);
                onClose();
              }}
              title="Dynasty Options"
            >
              <span>{activeDynasty.name}</span>
              <span className="badge active">Active</span>
            </a>
          ) : (
            <div className="kicker dynastyEmptyState">
              {dynasties == null || activeId === undefined ? "Loading..." : "No dynasty loaded"}
            </div>
          )}
          {otherDynasties.map((item) => (
            <a
              key={item.id}
              href="#"
              onClick={(event) => {
                event.preventDefault();
                openDynastyActions(item);
                onClose();
              }}
              title={`Open ${item.name} dynasty options`}
            >
              <span>{item.name}</span>
            </a>
          ))}
        </div>

        <div className="sidebarActionStack">
          {showRefresh && activeDynasty ? (
            <button
              className="primary"
              onClick={() => {
                refreshDynasty();
                onClose();
              }}
              disabled={!activeSource || Boolean(dynastyRefresh)}
            >
              Refresh Dynasty
            </button>
          ) : null}
          <button
            className="sidebarBtn"
            onClick={() => {
              setShowNewDynasty(true);
              onClose();
            }}
          >
            + New Dynasty
          </button>
          <button
            className="sidebarBtn"
            onClick={() => {
              maintenance.openBackup();
              onClose();
            }}
          >
            Import / Export
          </button>
          <button
            className="sidebarBtn"
            onClick={() => {
              maintenance.setShowOptimizeModal(true);
              onClose();
            }}
          >
            Optimize Database
          </button>
        </div>
      </div>
    </section>
  );
}

function MobileHeader({
  dynasty, pathname, navigate, search, backgroundLocation, pageLocation,
  drawerOpen, setDrawerOpen, dynastyOpen, setDynastyOpen,
}) {
  const { activeDynasty, source } = dynasty;
  const { activeSource, dynastyRefresh, refreshDynasty } = source;

  return (
    <div className="mobileHeader">
      <div className="container mobileHeaderBar">
        <div className="mobileHeaderActions">
          <button
            className="headerHamburger"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation"
            title="Open navigation"
          >
            <span />
            <span />
            <span />
          </button>
          {activeDynasty && (
            <button
              className="headerUploadBtn"
              onClick={refreshDynasty}
              disabled={!activeSource || Boolean(dynastyRefresh)}
            >
              Refresh Dynasty
            </button>
          )}
        </div>
        <div className="mobileTitle">NCAA Next Dynasty Tracker</div>
      </div>
      {drawerOpen ? (
        <div
          className="mobileDrawerOverlay"
          onClick={() => setDrawerOpen(false)}
          role="presentation"
        >
          <aside className="mobileDrawer" onClick={(event) => event.stopPropagation()}>
            <div className="mobileDrawerHeader">
              <div className="mobileDrawerTitle">Navigation</div>
              <button className="headerHamburger isClose" onClick={() => setDrawerOpen(false)} aria-label="Close navigation">
                <span />
                <span />
              </button>
            </div>
            <NavigationLinks pathname={pathname} navigate={navigate} />
            <GlobalSearch search={search} navigate={navigate}
              backgroundLocation={backgroundLocation} pageLocation={pageLocation} />
            <DynastyManagement dynasty={dynasty} dynastyOpen={dynastyOpen} setDynastyOpen={setDynastyOpen}
              id="compact-dynasty-management" onClose={() => setDrawerOpen(false)} showRefresh={false} />
          </aside>
        </div>
      ) : null}
    </div>
  );
}

function Sidebar({ dynasty, pathname, navigate, search, dynastyOpen, setDynastyOpen }) {
  return (
    <aside className="sidebar">
      <div className="brandRow">
        <h1>NCAA Next Dynasty Tracker</h1>
      </div>
      <NavigationLinks pathname={pathname} navigate={navigate} />
      {search}
      <DynastyManagement dynasty={dynasty} dynastyOpen={dynastyOpen} setDynastyOpen={setDynastyOpen}
        id="desktop-dynasty-management" />
    </aside>
  );
}

export default function AppLayout({
  location, pageLocation, backgroundLocation, navigate, dynasty, search, children, dialogs,
}) {
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [dynastyOpen, setDynastyOpen] = useState(true);

  useEffect(() => {
    setMobileDrawerOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const className = "mobile-drawer-open";
    const body = document.body;
    if (mobileDrawerOpen) {
      body.classList.add(className);
    } else {
      body.classList.remove(className);
    }
    return () => {
      body.classList.remove(className);
    };
  }, [mobileDrawerOpen]);

  function navigateFromMenu(href, options) {
    navigate(href, options);
    setMobileDrawerOpen(false);
  }

  return (
    <div className="shell">
      <MobileHeader dynasty={dynasty} pathname={pageLocation.pathname} navigate={navigateFromMenu}
        search={search} backgroundLocation={backgroundLocation} pageLocation={pageLocation}
        drawerOpen={mobileDrawerOpen} setDrawerOpen={setMobileDrawerOpen}
        dynastyOpen={dynastyOpen} setDynastyOpen={setDynastyOpen} />
      {!dynasty.clearingStorage && (
        <div className="container">
          <div className="shellGrid">
            <Sidebar dynasty={dynasty} pathname={pageLocation.pathname} navigate={navigateFromMenu}
              dynastyOpen={dynastyOpen} setDynastyOpen={setDynastyOpen}
              search={<GlobalSearch search={search} navigate={navigate}
                backgroundLocation={backgroundLocation} pageLocation={pageLocation} />} />
            {children}
          </div>
        </div>
      )}
      {dialogs}
    </div>
  );
}
