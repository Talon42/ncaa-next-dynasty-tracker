import { useLayoutEffect } from "react";
import { matchRoutes, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import BackBreadcrumb from "./BackBreadcrumb";
import ProfilePageModal from "../components/modals/ProfilePageModal";
import { RouteDetailActive } from "../components/football/ProfileLink";
import Schedule from "../features/schedule/Home";
import DynastyHome, { TeamDashboardPage } from "../features/dynastyHome/DynastyHome";
import Team from "../features/teams/Team";
import ConferenceStandings from "../features/standings/ConferenceStandings";
import TeamsIndex from "../features/teams/TeamsIndex";
import TeamStats from "../features/teams/TeamStats";
import PlayerStats from "../features/players/PlayerStats";
import PlayerRecords from "../features/playerRecords/PlayerRecords";
import TeamRosters from "../features/teams/TeamRosters";
import Recruiting from "../features/recruiting/Recruiting";
import Player from "../features/players/Player";
import Postseason from "../features/postseason/Postseason";
import BowlResults from "../features/postseason/BowlResults";
import Coaches from "../features/coaches/Coaches";
import Coach from "../features/coaches/Coach";
import CoachesPollRankings from "../features/rankings/CoachesPollRankings";
import PlayerAwards from "../features/awards/PlayerAwards";
import Award from "../features/awards/Award";
import GameBoxScore from "../features/gameBoxScore/GameBoxScore";

const detailRoutes = [
  { path: "/team/:tgid", title: "Team profile", View: Team },
  { path: "/player/:playerUid", title: "Player profile", View: Player },
  { path: "/coach/:ccid", title: "Coach profile", View: Coach },
  { path: "/award/:awardName", title: "Award results", View: Award },
  { path: "/postseason/bowl", title: "Bowl results", View: BowlResults },
  { path: "/game/:seasonYear/:week/:awayTgid/:homeTgid", title: "Game box score",
    size: "box-score", closeLabel: "Close box score", View: GameBoxScore },
];

function renderDetails(dynastyId, inModal, currentSeasonYear, dynasty) {
  return detailRoutes.map(({ path, View }) => {
    if (View === Team && !inModal) return <Route key={path} path={path} element={<TeamDashboardPage dynasty={dynasty} />} />;
    const props = View === GameBoxScore ? { dynastyId, inModal } : View === Team ? { inModal, currentSeasonYear } :
      View === Award || View === Coach ? { inModal } : {};
    return <Route key={path} path={path} element={<View {...props} />} />;
  });
}

function DynastyArchiveCoverage({ coverage }) {
  const entries = Object.entries(coverage ?? {});
  const partial = entries.filter(([, season]) => season.status === "partial").map(([year]) => year);
  if (!partial.length) return null;

  return (
    <p className="kicker">
      Partial season archives: {partial.join(", ")}.
    </p>
  );
}

function CreateDynastySplash({ onCreate }) {
  return (
    <div className="card" style={{ padding: 18 }}>
      <h2 style={{ marginTop: 0 }}>Create your first dynasty</h2>
      <p className="kicker">Create a dynasty to start importing seasons.</p>
      <button className="primary" onClick={onCreate}>
        + New Dynasty
      </button>
    </div>
  );
}

export default function AppRoutes({
  location, pageLocation, backgroundLocation, dynasty,
}) {
  const { dynasties, activeId, activeDynasty, importRevision, showNewDynasty, setShowNewDynasty } = dynasty;
  const navigate = useNavigate();
  const pathname = pageLocation.pathname;

  useLayoutEffect(() => {
    const previousRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    return () => { window.history.scrollRestoration = previousRestoration; };
  }, []);

  // Profile overlays and query-only filters keep the underlying page position.
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname]);
  const currentSeasonYear = activeDynasty?.loadedSaveStatus?.seasonYear ?? activeDynasty?.currentYear;
  const detail = backgroundLocation ? matchRoutes(detailRoutes, location)?.[0]?.route : null;
  const trail = detail ? location.state?.detailTrail ?? [] : [];
  const previous = trail.at(-1);
  const backTitle = previous && matchRoutes(detailRoutes, previous)?.[0]?.route.title;
  function backToDetail() {
    const { pathname, search, hash, key, state } = previous;
    navigate({ pathname, search, hash }, { replace: true,
      state: { ...state, detailFrameKey: key, backgroundLocation, detailTrail: trail.slice(0, -1) } });
  }
  // Keep links saved before Dynasty Home took over the root route working.
  const rootQuery = new URLSearchParams(pageLocation.search);
  const legacySchedule = ["season", "week", "conf", "view"].some((key) => rootQuery.has(key));
  const isWidePage = [
    "/", "/my-school", "/schedule", "/teams", "/team-stats", "/player-stats", "/player-records", "/team-rosters", "/recruiting",
    "/coaches", "/postseason", "/player-awards",
  ].includes(pathname) || pathname.startsWith("/team/") || pathname.startsWith("/coach/") || pathname.startsWith("/player/") || pathname.startsWith("/award/");

  return (
    <RouteDetailActive.Provider value={Boolean(detail)}>
      <main className="main shrink0">
        {dynasties == null ? null : dynasties.length === 0 && !showNewDynasty ? (
          <CreateDynastySplash onCreate={() => setShowNewDynasty(true)} />
        ) : dynasties == null || dynasties.length === 0 ? null : (
          <div
            className={[
              "card",
              "routedCard",
              isWidePage ? "routedCard--wide" : "routedCard--standard",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <div className="breadcrumbRow">
              <BackBreadcrumb />
            </div>
            <DynastyArchiveCoverage coverage={activeDynasty?.seasonCoverage} />
            <Routes key={importRevision} location={pageLocation}>
              <Route path="/" element={legacySchedule ? <Navigate to={{ pathname: "/schedule", search: pageLocation.search }} replace /> :
                <DynastyHome key={activeId} dynasty={activeDynasty} />} />
              <Route path="/my-school" element={<DynastyHome key={activeId} dynasty={activeDynasty} schoolOnly />} />
              <Route path="/schedule" element={<Schedule key={activeId} activeSeasonYear={currentSeasonYear}
                activeWeek={activeDynasty?.loadedSaveStatus?.week ?? activeDynasty?.lastDynastyImport?.week} />} />
              <Route path="/teams" element={<TeamsIndex />} />
              <Route path="/team-stats" element={<TeamStats />} />
              <Route path="/player-stats" element={<PlayerStats />} />
              <Route path="/player-records" element={<PlayerRecords key={activeId} dynasty={activeDynasty} />} />
              <Route path="/team-rosters" element={<TeamRosters />} />
              <Route path="/recruiting" element={<Recruiting key={activeId} dynastyId={activeId}
                currentYear={activeDynasty?.currentYear} offseasonRecruiting={activeDynasty?.offseasonRecruiting} />} />
              <Route path="/coaches" element={<Coaches />} />
              <Route path="/coaches-poll" element={<CoachesPollRankings />} />
              <Route path="/postseason" element={<Postseason />} />
              <Route path="/standings" element={<ConferenceStandings />} />
              <Route path="/player-awards" element={<PlayerAwards />} />
              {renderDetails(activeId, false, currentSeasonYear, activeDynasty)}
              <Route path="/import" element={<Navigate to="/" replace />} />
              <Route path="*" element={<div>Not found</div>} />
            </Routes>
          </div>
        )}
        {detail && (
          <ProfilePageModal title={detail.title} size={detail.size} closeLabel={detail.closeLabel}
            pageAction={detail.View === Coach ? { to: { pathname: location.pathname, search: location.search }, label: "Coach Page" } : undefined}
            onBack={previous ? backToDetail : undefined} backTitle={backTitle ? `Back to ${backTitle.toLowerCase()}` : undefined}
            layers={[...trail, { ...location, key: location.state?.detailFrameKey || location.key }].map((frame) => ({
              key: frame.key,
              content: <Routes location={frame}>{renderDetails(activeId, true, currentSeasonYear)}</Routes>,
            }))} />
        )}
      </main>
    </RouteDetailActive.Provider>
  );
}
