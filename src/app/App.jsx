// src/app/App.jsx
import { useEffect, useMemo, useRef, useState } from "react";
import { Navigate, Routes, Route, useNavigate, useLocation } from "react-router-dom";
import BackBreadcrumb from "./BackBreadcrumb";
import ModalOverlay from "../components/modals/ModalOverlay";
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
import { writePreviousRoute } from "../utils/previousRoute";
import { positionLabel } from "../domain/players/playerStatsUtils";
import { isSeniorBowlTeam } from "../domain/games/gameResults";
import { importSeasonBatch } from "../import/csvImport";
import { formatDynastyWeek } from "../import/dynastyProgress";
import {
  canSelectDynastyFolder,
  decodeDynastySource,
  getDynastySource,
  readDynastySource,
  selectDynastySource,
} from "../import/dynastySource";

import {
  createDynasty,
  db,
  deleteDynasty,
  getActiveDynastyId,
  listDynasties,
  setActiveDynastyId,
} from "../database/db";
import {
  exportDatabase,
  getImportPreview,
  importDatabase,
  validateBackupPayload,
} from "../database/backup";

const DEFAULT_DYNASTY_START_YEAR = 2026;
const FOLDER_ACCESS_REQUIRED = "Folder access requires the desktop app or a supported browser such as Chrome or Edge on HTTPS or localhost.";

function DynastyRefreshConfirmation({ preview, resolve }) {
  const { year, week, latest, gaps, historical, legacy, changed, removed, seasonComplete, retainedYears } = preview;
  const replacingResults = changed > 0 || removed > 0;
  const action = historical ? "Import Historical Save" : replacingResults ? "Replace Results" : "Import Anyway";
  const partialYears = gaps.filter((gap) => gap.status === "partial").map((gap) => gap.year);
  const missingYears = gaps.filter((gap) => gap.status === "missing").map((gap) => gap.year);

  return (
    <>
      <p>Save: <strong>{year} · {formatDynastyWeek(week)}</strong></p>
      {latest && <p>Latest archive: {latest.year} · {formatDynastyWeek(latest.week)}</p>}
      {historical && (
        <p>
          Import this save to fill the {year} archive and keep the latest season at {latest.year}.
          {!seasonComplete && " This save lacks a completed championship result, so the season will still be partial."}
        </p>
      )}
      {legacy && <p>The archived season came from CSV and has no recorded week. Importing this save will replace that season’s snapshot.</p>}
      {gaps.length > 0 && (
        <>
          {partialYears.length > 0 && <p>Seasons with incomplete archives: {partialYears.join(", ")}</p>}
          {missingYears.length > 0 && <p>Seasons without a snapshot: {missingYears.join(", ")}</p>}
          <p>If you have an earlier end-of-season save, you can cancel and refresh from it first. The archive will flag incomplete seasons if you continue.</p>
        </>
      )}
      {retainedYears.length > 0 && (
        <p>This refresh can recover some player stats or honors for {retainedYears.join(", ")}. Those seasons will still have partial coverage.</p>
      )}
      {replacingResults && (
        <p>
          This replaces the {year} snapshot. Previously archived results with a different score: {changed}.
          Results absent from the incoming save: {removed}.
        </p>
      )}
      <div className="importActions">
        <button onClick={() => resolve(false)}>Cancel</button>
        <button className="primary" onClick={() => resolve(true)}>{action}</button>
      </div>
    </>
  );
}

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

function Modal({ title, children, maxWidth = 560, onClose, canClose = true }) {
  return (
    <ModalOverlay onBackdropClick={canClose ? onClose : undefined}>
      <div className="card modalCard" style={{ width: "100%", maxWidth }}>
        <div className="modalHeader">
          <span aria-hidden="true" />
          <h2>{title}</h2>
          {canClose ? <button type="button" className="modalIconClose" onClick={onClose} aria-label="Close modal" /> : <span />}
        </div>
        <div style={{ marginTop: 4 }}>{children}</div>
      </div>
    </ModalOverlay>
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

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const backgroundLocation = location.state?.backgroundLocation;
  const pageLocation = backgroundLocation || location;

  // widen the routed card on TeamsIndex and Team Stats
  const isTeamsPage =
    pageLocation.pathname === "/team-stats" ||
    pageLocation.pathname === "/player-stats" ||
    pageLocation.pathname === "/team-rosters" ||
    pageLocation.pathname === "/recruiting" ||
    pageLocation.pathname === "/coaches" ||
    pageLocation.pathname.startsWith("/coach/");
  const isSchedulePage = pageLocation.pathname === "/";

  // `null` means "still loading", `[]` means "loaded, none exist".
  const [dynasties, setDynasties] = useState(null);
  // `undefined` means "still loading", `null` means "loaded, none selected".
  const [activeId, setActiveId] = useState(undefined);
  const [dynastyOpen, setDynastyOpen] = useState(true);

  const [showNewDynasty, setShowNewDynasty] = useState(false);
  const [newName, setNewName] = useState("");
  const [newStartYear, setNewStartYear] = useState(DEFAULT_DYNASTY_START_YEAR);
  const [newErr, setNewErr] = useState("");
  const [dynastySource, setDynastySource] = useState(null);
  const [dynastyRefresh, setDynastyRefresh] = useState(null);
  const [selectingFolder, setSelectingFolder] = useState(false);
  const [folderError, setFolderError] = useState("");
  const [hasAnySeasons, setHasAnySeasons] = useState(false);
  const [importRevision, setImportRevision] = useState(0);

  const [showDynastyActions, setShowDynastyActions] = useState(false);
  const [selectedDynasty, setSelectedDynasty] = useState(null);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletingDynasty, setDeletingDynasty] = useState(false);
  const [deleteBlocked, setDeleteBlocked] = useState(false);
  const [clearingStorage, setClearingStorage] = useState(false);
  const [optimizeBusy, setOptimizeBusy] = useState(false);
  const [optimizeBlocked, setOptimizeBlocked] = useState(false);
  const [optimizeErr, setOptimizeErr] = useState("");
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [showOptimizeModal, setShowOptimizeModal] = useState(false);
  const [importPayload, setImportPayload] = useState(null);
  const [importPreview, setImportPreview] = useState(null);
  const [importErr, setImportErr] = useState("");
  const [importStatus, setImportStatus] = useState("");
  const [importBusy, setImportBusy] = useState(false);
  const [importFileName, setImportFileName] = useState("");
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const lastRouteRef = useRef("");

  async function refresh() {
    const [list, id, gamesCount] = await Promise.all([
      listDynasties(),
      getActiveDynastyId(),
      db.games.count(),
    ]);

    setDynasties(list);
    setActiveId(id);
    setHasAnySeasons(gamesCount > 0);
    return list.find((dynasty) => dynasty.id === id) ?? null;
  }

  useEffect(() => {
    if (!activeId || clearingStorage) return;
    let active = true;
    // Load the saved handle before a refresh click so permission renewal can start in that gesture.
    getDynastySource(activeId)
      .then((source) => {
        if (active) setDynastySource({ dynastyId: activeId, source });
      })
      .catch((error) => {
        if (active) setDynastySource({ dynastyId: activeId, error: error.message || String(error) });
      });
    return () => {
      active = false;
    };
  }, [activeId, clearingStorage]);

  useEffect(() => {
    if (clearingStorage) return;
    let alive = true;
    (async () => {
      try {
        await refresh();
      } finally {
        if (!alive) return;
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (dynasties == null) return;
    if (dynasties.length === 0) {
      setShowNewDynasty(!showBackupModal);
      return;
    }
    setShowNewDynasty(false);
  }, [dynasties, showBackupModal]);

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

  useEffect(() => {
    if (backgroundLocation) return;
    const next = `${location.pathname}${location.search}`;
    const prev = lastRouteRef.current;
    if (prev && prev !== next) {
      writePreviousRoute(prev);
    }
    lastRouteRef.current = next;
  }, [location.pathname, location.search, backgroundLocation]);

  useEffect(() => {
    if (clearingStorage) return;
    if (!activeId) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }

    const q = String(searchQuery ?? "").trim().toLowerCase();
    if (q.length < 2) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }

    let alive = true;
    setSearchLoading(true);
    const timer = setTimeout(() => {
      (async () => {
        const [teamRows, coachRows, bowlRows, playerRows, identityRows] = await Promise.all([
          db.latestTeamSeasons.where({ dynastyId: activeId }).toArray(),
          db.latestCoaches.where({ dynastyId: activeId }).toArray(),
          db.bowlGames.where({ dynastyId: activeId }).toArray(),
          db.latestPlayerSeasons.where({ dynastyId: activeId }).toArray(),
          db.playerIdentities.where({ dynastyId: activeId }).toArray(),
        ]);

        if (!alive) return;

        const identityByUid = new Map(
          identityRows
            .map((r) => {
              const uid = String(r.playerUid ?? "").trim();
              return uid ? [uid, r] : null;
            })
            .filter(Boolean)
        );

        const teamLatestByTgid = new Map();
        for (const t of teamRows) {
          if (isSeniorBowlTeam(t.tgid)) continue;
          const tgid = String(t.tgid ?? "");
          if (tgid) teamLatestByTgid.set(tgid, t);
        }

        const coachLatestByCcid = new Map();
        for (const c of coachRows) {
          if (isSeniorBowlTeam(c.tgid)) continue;
          const ccid = String(c.ccid ?? "");
          if (ccid) coachLatestByCcid.set(ccid, c);
        }

        const playerLatestByUid = new Map();
        for (const p of playerRows) {
          if (isSeniorBowlTeam(p.tgid)) continue;
          const uid = String(p.playerUid ?? "").trim() || `pgid:${String(p.pgid ?? "").trim()}`;
          if (!uid) continue;
          playerLatestByUid.set(uid, { ...p });
        }

        const results = [];
        const addResult = (item) => results.push(item);
        const scoreOf = (text) => {
          const s = String(text ?? "").toLowerCase();
          if (!s) return null;
          if (s.startsWith(q)) return 0;
          if (s.includes(q)) return 1;
          return null;
        };

        for (const t of teamLatestByTgid.values()) {
          const name = `${String(t.tdna ?? "").trim()} ${String(t.tmna ?? "").trim()}`.trim();
          const score = scoreOf(name) ?? scoreOf(t.tgid);
          if (score == null) continue;
          addResult({
            type: "Team",
            label: name || `TGID ${t.tgid}`,
            href: `/team/${t.tgid}`,
            score,
          });
        }

        for (const c of coachLatestByCcid.values()) {
          const first = String(c.firstName ?? "").trim();
          const last = String(c.lastName ?? "").trim();
          const name = `${first} ${last}`.trim();
          const score = scoreOf(name) ?? scoreOf(c.ccid);
          if (score == null) continue;
          addResult({
            type: "Coach",
            label: name || `Coach ${c.ccid}`,
            href: `/coach/${c.ccid}`,
            score,
          });
        }

        for (const p of playerLatestByUid.values()) {
          const playerUid = String(p.playerUid ?? "").trim();
          if (!playerUid) continue;
          const identity = identityByUid.get(playerUid) || null;
          const first = String(identity?.firstName ?? p.firstName ?? "").trim();
          const last = String(identity?.lastName ?? p.lastName ?? "").trim();
          const name = `${first} ${last}`.trim();
          const score = scoreOf(name);
          if (score == null) continue;
          const tgid = String(p.tgid ?? "").trim();
          const teamRow = tgid ? teamLatestByTgid.get(tgid) || null : null;
          const teamName = teamRow
            ? `${String(teamRow.tdna ?? "").trim()} ${String(teamRow.tmna ?? "").trim()}`.trim()
            : tgid
              ? `TGID ${tgid}`
              : "Unknown Team";
          const posLabel = positionLabel(p.position) || "Unknown Pos";
          const labelName = name || "Unknown Player";
          const label = `${labelName}, ${posLabel}, ${teamName}`;
          addResult({
            type: "Player",
            label,
            href: `/player/${playerUid}`,
            score,
          });
        }

        const seenBowls = new Set();
        for (const b of bowlRows) {
          const name = String(b.bnme ?? "").trim();
          if (!name) continue;
          const key = name.toLowerCase();
          if (seenBowls.has(key)) continue;
          const score = scoreOf(name);
          if (score == null) continue;
          seenBowls.add(key);
          addResult({
            type: "Bowl",
            label: name,
            href: `/postseason/bowl?name=${encodeURIComponent(name)}`,
            score,
          });
        }

        results.sort((a, b) => {
          if (a.score !== b.score) return a.score - b.score;
          return a.label.localeCompare(b.label);
        });

        setSearchResults(results.slice(0, 12));
        setSearchLoading(false);
      })().catch(() => {
        if (!alive) return;
        setSearchLoading(false);
      });
    }, 200);

    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [activeId, searchQuery]);

  const activeDynasty = useMemo(
    () => (dynasties || []).find((d) => d.id === activeId) || null,
    [dynasties, activeId]
  );
  const otherDynasties = useMemo(
    () => (dynasties || []).filter((d) => d.id !== activeId),
    [dynasties, activeId]
  );
  const activeSource = dynastySource?.dynastyId === activeId ? dynastySource : null;
  const folderAccessSupported = canSelectDynastyFolder();
  const configuringActiveDynasty = selectedDynasty?.id === activeId;

  function openDynastyActions(d) {
    setFolderError("");
    setSelectedDynasty(d);
    setShowDynastyActions(true);
  }

  async function loadDynasty(id) {
    await setActiveDynastyId(id);
    setActiveId(id);
    setShowDynastyActions(false);
    setSelectedDynasty(null);
    navigate("/");
    window.location.reload();
  }

  function askDeleteDynasty() {
    setShowDynastyActions(false);
    setShowDeleteConfirm(true);
  }

  async function confirmDeleteDynasty() {
    const d = selectedDynasty;
    setShowDeleteConfirm(false);
    setSelectedDynasty(null);
    if (!d) return;

    setDeletingDynasty(true);
    setClearingStorage(true);
    const result = await deleteDynasty(d.id);
    if (result?.blocked) {
      setDeletingDynasty(false);
      setDeleteBlocked(true);
      setClearingStorage(false);
      return;
    }
    if (result?.clearedAll) {
      setActiveId(null);
      navigate("/");
      window.location.reload();
      return;
    }
    await refresh();
    navigate("/");
    window.location.reload();
  }

  async function optimizeDatabase() {
    setOptimizeBlocked(false);
    setOptimizeErr("");
    setOptimizeBusy(true);
    try {
      const payload = await exportDatabase({ keepLocalSources: true });
      db.close();
      const result = await new Promise((resolve) => {
        const req = indexedDB.deleteDatabase(db.name);
        req.onsuccess = () => resolve({ clearedAll: true, blocked: false });
        req.onerror = () => resolve({ clearedAll: false, blocked: false, error: req.error });
        req.onblocked = () => resolve({ clearedAll: false, blocked: true });
      });

      if (result?.blocked) {
        setOptimizeBusy(false);
        setOptimizeBlocked(true);
        await db.open();
        return;
      }

      await db.open();
      await importDatabase(payload, { keepLocalSources: true });
      window.location.reload();
    } catch (e) {
      setOptimizeErr(e?.message || String(e));
      setOptimizeBusy(false);
      try {
        await db.open();
      } catch {
        // ignore open errors
      }
    }
  }

  function resetImportState() {
    setImportPayload(null);
    setImportPreview(null);
    setImportErr("");
    setImportStatus("");
    setImportBusy(false);
    setImportFileName("");
  }

  async function onExportDatabase() {
    setImportErr("");
    setImportStatus("");
    try {
      const payload = await exportDatabase();
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `dynasty-tracker-backup-${stamp}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setImportStatus("Export complete.");
    } catch (e) {
      setImportErr(e?.message || String(e));
    }
  }

  async function onSelectBackupFile(e) {
    const file = e.target.files?.[0] || null;
    resetImportState();
    if (!file) return;
    setImportFileName(file.name);
    try {
      const text = await file.text();
      const payload = JSON.parse(text);
      const validation = validateBackupPayload(payload);
      if (!validation.ok) {
        setImportErr(validation.error);
        return;
      }
      const preview = await getImportPreview(payload);
      if (preview.idConflicts.length) {
        setImportErr("Backup conflicts with existing dynasty IDs.");
        setImportPreview(preview);
        return;
      }
      setImportPayload(payload);
      setImportPreview(preview);
    } catch (err) {
      setImportErr(err?.message || "Unable to read backup file.");
    }
  }

  async function onImportDatabase() {
    if (!importPayload) return;
    setImportErr("");
    setImportStatus("");
    setImportBusy(true);
    try {
      await importDatabase(importPayload);
      await refresh();
      setShowBackupModal(false);
      resetImportState();
      navigate("/");
      window.location.reload();
    } catch (e) {
      setImportErr(e?.message || String(e));
      setImportBusy(false);
    }
  }


  async function onCreateDynasty() {
    setNewErr("");
    try {
      await createDynasty({ name: newName, startYear: newStartYear });
      setShowNewDynasty(false);
      setNewName("");
      setNewStartYear(DEFAULT_DYNASTY_START_YEAR);
      const dynasty = await refresh();
      navigate("/");
      setImportRevision((revision) => revision + 1);
      if (dynasty) openDynastyActions(dynasty);
    } catch (e) {
      setNewErr(e?.message || String(e));
    }
  }

  async function changeDynastyFolder() {
    setSelectingFolder(true);
    setFolderError("");
    try {
      const source = await selectDynastySource(activeId);
      if (source) setDynastySource({ dynastyId: activeId, source });
    } catch (error) {
      if (error.name !== "AbortError") setFolderError(error.message || String(error));
    } finally {
      setSelectingFolder(false);
    }
  }

  async function refreshDynasty() {
    if (!activeDynasty || dynastyRefresh) return;
    try {
      if (!folderAccessSupported) {
        throw new Error(FOLDER_ACCESS_REQUIRED);
      }
      if (activeSource?.error) throw new Error(activeSource.error);
      const source = activeSource?.source;
      if (!source) throw new Error("Select this dynasty’s save folder in Dynasty Options.");

      setDynastyRefresh({ status: "Reading the saved dynasty..." });
      const buffer = await readDynastySource(source);
      setDynastyRefresh({ status: "Decoding the save and checking the season..." });
      const { files, progress, deferred } = await decodeDynastySource(buffer);
      setDynastyRefresh({ status: "Checking the save against the archive..." });
      const result = await importSeasonBatch({
        dynastyId: activeId,
        files: files?.map(({ name, type, text }) => new File([text], name, { type })),
        options: {
          dynastyProgress: { ...progress, deferred },
          confirmDynastyImport: (preview) => new Promise((resolve) => {
            setDynastyRefresh({
              preview,
              resolve: (confirmed) => {
                if (confirmed) setDynastyRefresh({ status: "Updating the archive..." });
                resolve(confirmed);
              },
            });
          }),
        },
      });
      if (result.cancelled) {
        setDynastyRefresh(null);
        return;
      }
      setDynastyRefresh({ status: "Refreshing the tracker..." });
      await refresh();
      setImportRevision((revision) => revision + 1);
      setDynastyRefresh(null);
    } catch (error) {
      setDynastyRefresh({ error: error.message || String(error) });
    }
  }

  const navItems = useMemo(
    () =>
      [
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
      ],
    []
  );

  function navHref(item) {
    return item.getHref ? item.getHref() : item.path;
  }

  function isNavActive(item) {
    if (item.path === "/") return pageLocation.pathname === "/";
    return pageLocation.pathname === item.path;
  }

  function handleNavClick(item) {
    navigate(navHref(item));
    setMobileDrawerOpen(false);
  }

  useEffect(() => {
    setMobileDrawerOpen(false);
  }, [location.pathname, location.search]);

  return (
    <div className="shell">
      <div className="mobileHeader">
        <div className="container mobileHeaderBar">
          <div className="mobileHeaderActions">
            <button
              className="headerHamburger"
              onClick={() => setMobileDrawerOpen(true)}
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
        {mobileDrawerOpen ? (
          <div
            className="mobileDrawerOverlay"
            onClick={() => setMobileDrawerOpen(false)}
            role="presentation"
          >
            <aside className="mobileDrawer" onClick={(e) => e.stopPropagation()}>
              <div className="mobileDrawerHeader">
                <div className="mobileDrawerTitle">Navigation</div>
                <button className="headerHamburger isClose" onClick={() => setMobileDrawerOpen(false)}>
                  <span />
                  <span />
                </button>
              </div>
              <div className="sideSection" style={{ borderTop: "none", paddingTop: 0, marginTop: 0 }}>
                <div className="sideTitle" style={{ marginBottom: 8 }}>
                  Pages
                </div>
                <div className="sideNav">
                  {navItems
                    .slice()
                    .sort((a, b) => a.label.localeCompare(b.label))
                    .map((item) => (
                      <a
                        key={item.key}
                        href="#"
                        className={isNavActive(item) ? "active" : ""}
                        onClick={(e) => {
                          e.preventDefault();
                          handleNavClick(item);
                        }}
                        title={item.title}
                      >
                        <span>{item.label}</span>
                      </a>
                    ))}
                </div>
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
                        setMobileDrawerOpen(false);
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
                        setMobileDrawerOpen(false);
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
                      setMobileDrawerOpen(false);
                    }}
                    style={{ width: "100%" }}
                  >
                    + New Dynasty
                  </button>
                  <button
                    className="sidebarBtn"
                    onClick={() => {
                      resetImportState();
                      setShowBackupModal(true);
                      setMobileDrawerOpen(false);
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
      {!clearingStorage && (
        <div className="container">
          <div className="shellGrid">
          <aside className="sidebar">
          <div className="brandRow" style={{ marginBottom: 10 }}>
            <h1>NCAA Next Dynasty Tracker</h1>
          </div>

          {/* Navigation */}
          <div className="sideSection" style={{ borderTop: "none", paddingTop: 0, marginTop: 0 }}>
            <div className="sideTitle" style={{ marginBottom: 8 }}>
              Navigation
            </div>

            <div className="sideNav">
              {navItems
                .slice()
                .sort((a, b) => a.label.localeCompare(b.label))
                .map((item) => (
                  <a
                    key={item.key}
                    href="#"
                    className={isNavActive(item) ? "active" : ""}
                    onClick={(e) => {
                      e.preventDefault();
                      handleNavClick(item);
                    }}
                    title={item.title}
                  >
                    <span>{item.label}</span>
                  </a>
                ))}
            </div>
          </div>

          {/* Search */}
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
                  onClick={() => {
                    resetImportState();
                    setShowBackupModal(true);
                  }}
                  style={{ width: "100%" }}
                >
                  Import / Export
                </button>

                <button
                  className="sidebarBtn"
                  onClick={() => setShowOptimizeModal(true)}
                  style={{ width: "100%" }}
                >
                  Optimize Database
                </button>
              </div>
            </>
          ) : null}
        </div>
          </aside>

          <main className="main shrink0">
          {dynasties == null ? null : dynasties.length === 0 && !showNewDynasty ? (
            <CreateDynastySplash onCreate={() => setShowNewDynasty(true)} />
          ) : dynasties == null || dynasties.length === 0 ? null : (
              <div
                className={[
                  "card",
                  "routedCard",
                  isTeamsPage ? "cardWide" : "",
                  isSchedulePage ? "cardSchedule" : "",
                  pageLocation.pathname.startsWith("/player/") ? "cardPlayer" : "",
                  pageLocation.pathname === "/player-stats" ||
                  pageLocation.pathname === "/team-stats" ||
                  pageLocation.pathname === "/team-rosters" ||
                  pageLocation.pathname === "/recruiting" ||
                  pageLocation.pathname === "/teams" ||
                  pageLocation.pathname === "/coaches" ||
                  pageLocation.pathname.startsWith("/coach/") ||
                  pageLocation.pathname === "/postseason" ||
                  pageLocation.pathname === "/player-awards" ||
                  pageLocation.pathname.startsWith("/award/")
                    ? "cardStatsWide"
                    : "",
                  pageLocation.pathname === "/coaches-poll" ? "pollRankingsCard" : "",
                  pageLocation.pathname === "/standings" ||
                  pageLocation.pathname === "/coaches-poll" ||
                  pageLocation.pathname.startsWith("/postseason/bowl")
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
          </div>
        </div>
      )}

      {/* New Dynasty Modal */}
      {showNewDynasty && (
        <Modal title="Create New Dynasty" maxWidth={420} onClose={() => setShowNewDynasty(false)}>
          <div className="importModal">
            <label className="importField">
              <span>Dynasty Name</span>
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., My Dynasty"
              />
            </label>

            <label className="importField">
              <span>Starting Year</span>
              <input
                type="number"
                value={newStartYear}
                onChange={(e) => setNewStartYear(Number(e.target.value))}
              />
            </label>

            {newErr && <p className="kicker" style={{ color: "#ff9b9b" }}>{newErr}</p>}

            <div className="importActions">
              {hasAnySeasons ? (
                <button onClick={() => setShowNewDynasty(false)}>Cancel</button>
              ) : null}
              <button className="primary" onClick={onCreateDynasty}>
                Create Dynasty
              </button>
            </div>

            {!hasAnySeasons ? (
              <div className="importActions" style={{ marginTop: 10 }}>
                <button
                  onClick={() => {
                    resetImportState();
                    setShowBackupModal(true);
                  }}
                >
                  Load Backup
                </button>
              </div>
            ) : null}
          </div>
        </Modal>
      )}

      {dynastyRefresh && (
        <Modal title="Refresh Dynasty" maxWidth={380}
          canClose={Boolean(dynastyRefresh.error || dynastyRefresh.preview)}
          onClose={() => {
            if (dynastyRefresh.preview) dynastyRefresh.resolve(false);
            else setDynastyRefresh(null);
          }}>
          <div className="importModal">
            <div>
              <strong>{activeDynasty?.name}</strong>
              {activeSource?.source && <p className="kicker">Save folder: {activeSource.source.name}</p>}
            </div>
            {dynastyRefresh.error ? (
              <>
                <p className="kicker backupError" role="alert">{dynastyRefresh.error}</p>
                <div className="importActions">
                  {activeDynasty && folderAccessSupported && (
                    <button onClick={() => {
                      setDynastyRefresh(null);
                      openDynastyActions(activeDynasty);
                    }}>
                      Dynasty Options
                    </button>
                  )}
                </div>
              </>
            ) : dynastyRefresh.preview ? (
              <DynastyRefreshConfirmation preview={dynastyRefresh.preview} resolve={dynastyRefresh.resolve} />
            ) : (
              <div className="refreshLoadingStatus" role="status">
                <div className="loadingSpinner" aria-hidden="true" />
                <p className="kicker">{dynastyRefresh.status}</p>
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* Dynasty Options Modal */}
      {showDynastyActions && selectedDynasty && (
        <Modal title="Dynasty Options" canClose={!selectingFolder} onClose={() => setShowDynastyActions(false)}>
          <p className="kicker">
            Selected: <b>{selectedDynasty.name}</b>
          </p>

          {configuringActiveDynasty && (
            <>
              <p className="kicker">
                {!activeSource
                  ? "Loading folder connection..."
                  : activeSource.source
                    ? "Save folder: " + activeSource.source.name
                    : "No save folder selected. Choose the individual dynasty save folder inside your PCSX2 folder memory card."}
              </p>
              {activeDynasty?.lastDynastyImport && (
                <p className="kicker">
                  Last successful refresh: {activeDynasty.lastDynastyImport.seasonYear} ·{" "}
                  {formatDynastyWeek(activeDynasty.lastDynastyImport.week)} ·{" "}
                  {new Date(activeDynasty.lastDynastyImport.importedAt).toLocaleString()}
                </p>
              )}
              {!folderAccessSupported && (
                <p className="kicker backupError">{FOLDER_ACCESS_REQUIRED}</p>
              )}
              {(folderError || activeSource?.error) && (
                <p className="kicker backupError" role="alert">{folderError || activeSource.error}</p>
              )}
            </>
          )}

          <div className="importActions">
            {configuringActiveDynasty ? (
              <button
                onClick={changeDynastyFolder}
                disabled={!folderAccessSupported || !activeSource || selectingFolder}
              >
                {activeSource?.source ? "Change Dynasty Folder" : "Select Dynasty Folder"}
              </button>
            ) : (
              <button className="primary" onClick={() => loadDynasty(selectedDynasty.id)}>
                Load
              </button>
            )}
            <button className="primary" onClick={askDeleteDynasty} disabled={selectingFolder}>
              Delete
            </button>
          </div>
        </Modal>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && selectedDynasty && (
        <Modal title="Confirm Delete" onClose={() => setShowDeleteConfirm(false)}>
          <p>
            Delete dynasty <b>{selectedDynasty.name}</b>?
          </p>
          <p className="kicker">
            This permanently deletes all seasons, teams, and games for this dynasty.
          </p>

          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
            <button onClick={() => setShowDeleteConfirm(false)}>Cancel</button>
            <button className="danger" onClick={confirmDeleteDynasty}>
              Yes, delete
            </button>
          </div>
        </Modal>
      )}

      {deletingDynasty && (
        <ModalOverlay>
          <div className="card" style={{ width: "100%", maxWidth: 420, textAlign: "center" }}>
            <div className="loadingSpinner" aria-hidden="true" />
            <div style={{ marginTop: 12, fontWeight: 700 }}>Deleting dynasty...</div>
            <div className="kicker" style={{ marginTop: 6 }}>
              Please wait while storage is cleared.
            </div>
          </div>
        </ModalOverlay>
      )}

      {deleteBlocked && (
        <Modal title="Unable to Clear Storage" maxWidth={520} onClose={() => setDeleteBlocked(false)}>
          <p>
            The database could not be deleted because another tab or window is still using it.
          </p>
          <p className="kicker">
            Please close other tabs for this app and try deleting the dynasty again.
          </p>
        </Modal>
      )}

      {optimizeBusy && (
        <ModalOverlay>
          <div className="card" style={{ width: "100%", maxWidth: 420, textAlign: "center" }}>
            <div className="loadingSpinner" aria-hidden="true" />
            <div style={{ marginTop: 12, fontWeight: 700 }}>Optimizing database...</div>
            <div className="kicker" style={{ marginTop: 6 }}>
              Please wait while data is compacted.
            </div>
          </div>
        </ModalOverlay>
      )}

      {optimizeBlocked && (
        <Modal title="Unable to Optimize" maxWidth={520} onClose={() => setOptimizeBlocked(false)}>
          <p>
            The database could not be rebuilt because another tab or window is still using it.
          </p>
          <p className="kicker">
            Close other tabs for this app and try again.
          </p>
        </Modal>
      )}

      {/* Backup Modal */}
      {showBackupModal && (
        <Modal title="Import / Export" onClose={() => {
          setShowBackupModal(false);
          resetImportState();
        }}>
          <div className="importModal backupModal">
            <div className="backupSection">
              <h3 style={{ marginTop: 0 }}>Export Database</h3>
              <p className="kicker importDescription">
                Exports the entire local database to one file.
              </p>
              <div className="importActions">
                <button className="primary" onClick={onExportDatabase}>
                  Export Database
                </button>
              </div>
            </div>

            <div className="backupDivider" />

            <div className="backupSection">
              <h3 style={{ marginTop: 0 }}>Import Database</h3>
              <p className="kicker importDescription">
                Only Dynasties with matching names will be overwritten.
              </p>

              <div className="backupFilePicker">
                <input
                  id="backupFileInput"
                  className="backupFileInput"
                  type="file"
                  accept=".json"
                  onChange={onSelectBackupFile}
                />
                <label className="fileButton" htmlFor="backupFileInput">
                  Choose Backup File
                </label>
                <div className="backupFileName">
                  {importFileName ? importFileName : "No file chosen"}
                </div>
              </div>

              {importPreview ? (
                <div className="backupPreview">
                  <div className="kicker">Dynasties in file: {importPreview.totalDynasties}</div>
                  <div className="kicker">
                    Will overwrite:{" "}
                    {importPreview.overwriteNames.length
                      ? importPreview.overwriteNames.join(", ")
                      : "None"}
                  </div>
                  <div className="kicker">
                    Will add:{" "}
                    {importPreview.addNames.length ? importPreview.addNames.join(", ") : "None"}
                  </div>
                </div>
              ) : null}

              {importErr ? (
                <div className="kicker backupError">{importErr}</div>
              ) : null}

              {importStatus ? (
                <div className="kicker backupStatus">{importStatus}</div>
              ) : null}

              <div className="importActions">
                <button
                  className="primary"
                  onClick={onImportDatabase}
                  disabled={!importPayload || importBusy}
                >
                  Import Database
                </button>
              </div>
            </div>

          </div>
        </Modal>
      )}

      {showOptimizeModal && (
        <Modal title="Optimize Database" maxWidth={520} onClose={() => setShowOptimizeModal(false)}>
          <div className="importModal backupModal">
            <div className="backupSection">
              <p className="kicker importDescription">
                Compacts local storage by rebuilding the database. Dynasties remain intact.
              </p>
              <p className="kicker importDescription">
                <b>Only use this if experiencing storage or performance issue.</b>
              </p>
              {optimizeErr ? <div className="kicker backupError">{optimizeErr}</div> : null}
              <div className="importActions">
                <button
                  className="danger"
                  onClick={() => {
                    setShowOptimizeModal(false);
                    optimizeDatabase();
                  }}
                >
                  Optimize Database
                </button>
              </div>
            </div>
          </div>
        </Modal>
      )}

    </div>
  );
}
