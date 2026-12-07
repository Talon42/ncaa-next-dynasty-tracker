import { Navigate, Route, Routes } from "react-router-dom";
import BackBreadcrumb from "./BackBreadcrumb";
import ProfilePageModal from "../components/modals/ProfilePageModal";
import Home from "../features/schedule/Home";
import Team from "../features/teams/Team";
import ConferenceStandings from "../features/standings/ConferenceStandings";
import TeamsIndex from "../features/teams/TeamsIndex";
import TeamStats from "../features/teams/TeamStats";
import PlayerStats from "../features/players/PlayerStats";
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

function DynastyArchiveCoverage({ coverage }) {
  const entries = Object.entries(coverage ?? {});
  if (!entries.length) return null;
  const partial = entries.filter(([, season]) => season.status === "partial").map(([year]) => year);
  const missing = entries.filter(([, season]) => season.status === "missing").map(([year]) => year);
  return (
    <p className="kicker">
      {partial.length > 0 && `Partial season archives: ${partial.join(", ")}. `}
      {missing.length > 0 && `Missing season archives: ${missing.join(", ")}. `}
      Career totals may omit games or stats from those seasons.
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
  const pathname = pageLocation.pathname;
  const isWidePage =
    pathname === "/team-stats" ||
    pathname === "/player-stats" ||
    pathname === "/team-rosters" ||
    pathname === "/recruiting" ||
    pathname === "/coaches" ||
    pathname.startsWith("/coach/");
  const isSchedulePage = pathname === "/";

  return (
    <main className="main shrink0">
      {dynasties == null ? null : dynasties.length === 0 && !showNewDynasty ? (
        <CreateDynastySplash onCreate={() => setShowNewDynasty(true)} />
      ) : dynasties == null || dynasties.length === 0 ? null : (
        <div
          className={[
            "card",
            "routedCard",
            isWidePage ? "cardWide" : "",
            isSchedulePage ? "cardSchedule" : "",
            pathname.startsWith("/player/") ? "cardPlayer" : "",
            pathname === "/player-stats" ||
            pathname === "/team-stats" ||
            pathname === "/team-rosters" ||
            pathname === "/recruiting" ||
            pathname === "/teams" ||
            pathname === "/coaches" ||
            pathname.startsWith("/coach/") ||
            pathname === "/postseason" ||
            pathname === "/player-awards" ||
            pathname.startsWith("/award/")
              ? "cardStatsWide"
              : "",
            pathname === "/coaches-poll" ? "pollRankingsCard" : "",
            pathname === "/standings" ||
            pathname === "/coaches-poll" ||
            pathname.startsWith("/postseason/bowl")
              ? "cardFixedMax"
              : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <div className="breadcrumbRow">
            <BackBreadcrumb />
          </div>
          <DynastyArchiveCoverage coverage={activeDynasty?.seasonCoverage} />
          <Routes key={importRevision} location={pageLocation}>
            <Route path="/" element={<Home />} />
            <Route path="/teams" element={<TeamsIndex />} />
            <Route path="/team/:tgid" element={<Team />} />
            <Route path="/team-stats" element={<TeamStats />} />
            <Route path="/player-stats" element={<PlayerStats />} />
            <Route path="/team-rosters" element={<TeamRosters />} />
            <Route path="/recruiting" element={<Recruiting key={activeId} dynastyId={activeId}
              currentYear={activeDynasty?.currentYear} offseasonRecruiting={activeDynasty?.offseasonRecruiting} />} />
            <Route path="/player/:playerUid" element={<Player />} />
            <Route path="/coaches" element={<Coaches />} />
            <Route path="/coaches-poll" element={<CoachesPollRankings />} />
            <Route path="/coach/:ccid" element={<Coach />} />
            <Route path="/postseason" element={<Postseason />} />
            <Route path="/postseason/bowl" element={<BowlResults />} />
            <Route path="/standings" element={<ConferenceStandings />} />
            <Route path="/player-awards" element={<PlayerAwards />} />
            <Route path="/award/:awardName" element={<Award />} />
            <Route path="/import" element={<Navigate to="/" replace />} />
            <Route path="*" element={<div>Not found</div>} />
          </Routes>
        </div>
      )}
      {backgroundLocation && (
        <Routes location={location} key={`profile-modal-${importRevision}`}>
          <Route path="/player/:playerUid" element={<ProfilePageModal title="Player profile" size="expanded"><Player /></ProfilePageModal>} />
          <Route path="/coach/:ccid" element={<ProfilePageModal title="Coach profile" size="expanded"><Coach /></ProfilePageModal>} />
        </Routes>
      )}
    </main>
  );
}
