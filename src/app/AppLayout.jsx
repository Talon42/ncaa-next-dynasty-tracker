import { useEffect, useState } from "react";
import GlobalSearch from "./GlobalSearch";
import NavigationLinks from "./NavigationLinks";

function MobileHeader({ dynasty, pathname, navigate, drawerOpen, setDrawerOpen }) {
  const {
    activeDynasty, otherDynasties, activeId, dynasties, openDynastyActions,
    setShowNewDynasty, source, maintenance,
  } = dynasty;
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
          <aside className="mobileDrawer" onClick={(e) => e.stopPropagation()}>
            <div className="mobileDrawerHeader">
              <div className="mobileDrawerTitle">Navigation</div>
              <button className="headerHamburger isClose" onClick={() => setDrawerOpen(false)}>
                <span />
                <span />
              </button>
            </div>
            <div className="sideSection" style={{ borderTop: "none", paddingTop: 0, marginTop: 0 }}>
              <div className="sideTitle" style={{ marginBottom: 8 }}>
                Pages
              </div>
              <NavigationLinks pathname={pathname} navigate={navigate} />
            </div>
            <div className="sideSection">
              <div className="sideTitleRow">
                <div className="sideTitle">Dynasties</div>
              </div>
              <div className="sideNav">
                {activeDynasty ? (
                  <a
                    href="#"
                    className="active"
                    onClick={(e) => {
                      e.preventDefault();
                      openDynastyActions(activeDynasty);
                      setDrawerOpen(false);
                    }}
                    title="Dynasty Options"
                  >
                    <span>{activeDynasty.name}</span>
                    <span className="badge active">Active</span>
                  </a>
                ) : (
                  <span className="kicker">
                    {dynasties == null || activeId === undefined ? "Loading..." : "No dynasty loaded"}
                  </span>
                )}
                {otherDynasties.map((d) => (
                  <a
                    key={d.id}
                    href="#"
                    onClick={(e) => {
                      e.preventDefault();
                      openDynastyActions(d);
                      setDrawerOpen(false);
                    }}
                  >
                    <span>{d.name}</span>
                  </a>
                ))}
              </div>
              <div className="sidebarActionStack">
                <button
                  className="sidebarBtn"
                  onClick={() => {
                    setShowNewDynasty(true);
                    setDrawerOpen(false);
                  }}
                  style={{ width: "100%" }}
                >
                  + New Dynasty
                </button>
                <button
                  className="sidebarBtn"
                  onClick={() => {
                    maintenance.openBackup();
                    setDrawerOpen(false);
                  }}
                  style={{ width: "100%" }}
                >
                  Import / Export
                </button>
              </div>
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}

function Sidebar({ dynasty, pathname, navigate, search, dynastyOpen, setDynastyOpen }) {
  const { activeDynasty, otherDynasties, openDynastyActions, setShowNewDynasty, source, maintenance } = dynasty;
  const { activeSource, dynastyRefresh, refreshDynasty } = source;

  return (
    <aside className="sidebar">
      <div className="brandRow" style={{ marginBottom: 10 }}>
        <h1>NCAA Next Dynasty Tracker</h1>
      </div>

      {/* Navigation */}
      <div className="sideSection" style={{ borderTop: "none", paddingTop: 0, marginTop: 0 }}>
        <div className="sideTitle" style={{ marginBottom: 8 }}>
          Navigation
        </div>

        <NavigationLinks pathname={pathname} navigate={navigate} />
      </div>

      {search}

      {/* Dynasties */}
      <div className="sideSection">
        <div className="sideTitleRow">
          <div className="sideTitle">Dynasties</div>
          <button className="toggleBtn" onClick={() => setDynastyOpen((v) => !v)}>
            {dynastyOpen ? "Collapse" : "Expand"}
          </button>
        </div>

        {dynastyOpen ? (
          <>
            <div className="sideNav">
              {activeDynasty ? (
                <>
                  <a
                    href="#"
                    className="active"
                    onClick={(e) => {
                      e.preventDefault();
                      openDynastyActions(activeDynasty);
                    }}
                    title="Dynasty Options"
                  >
                    <span>{activeDynasty.name}</span>
                    <span className="badge active">Active</span>
                  </a>
                </>
              ) : null}

              {otherDynasties.map((d) => (
                <a
                  key={d.id}
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    openDynastyActions(d);
                  }}
                >
                  <span>{d.name}</span>
                </a>
              ))}
            </div>

            <div className="sidebarActionStack">
              {activeDynasty ? (
                <button
                  className="primary"
                  onClick={refreshDynasty}
                  style={{ width: "100%" }}
                  disabled={!activeSource || Boolean(dynastyRefresh)}
                >
                  Refresh Dynasty
                </button>
              ) : null}

              <button
                className="sidebarBtn"
                onClick={() => setShowNewDynasty(true)}
                style={{ width: "100%" }}
              >
                + New Dynasty
              </button>

              <button
                className="sidebarBtn"
                onClick={maintenance.openBackup}
                style={{ width: "100%" }}
              >
                Import / Export
              </button>

              <button
                className="sidebarBtn"
                onClick={() => maintenance.setShowOptimizeModal(true)}
                style={{ width: "100%" }}
              >
                Optimize Database
              </button>
            </div>
          </>
        ) : null}
      </div>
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

  function navigateFromMenu(href) {
    navigate(href);
    setMobileDrawerOpen(false);
  }

  return (
    <div className="shell">
      <MobileHeader dynasty={dynasty} pathname={pageLocation.pathname} navigate={navigateFromMenu}
        drawerOpen={mobileDrawerOpen} setDrawerOpen={setMobileDrawerOpen} />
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
