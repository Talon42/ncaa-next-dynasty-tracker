import { useEffect, useMemo, useState } from "react";
import {
  createDynasty,
  db,
  deleteDynasty,
  getActiveDynastyId,
  listDynasties,
  setActiveDynastyId,
} from "../database/db";
import useDatabaseMaintenance from "./useDatabaseMaintenance";
import useDynastyRefresh from "./useDynastyRefresh";

const DEFAULT_DYNASTY_START_YEAR = 2026;

export default function useDynasties(navigate) {
  // `null` means "still loading", `[]` means "loaded, none exist".
  const [dynasties, setDynasties] = useState(null);
  // `undefined` means "still loading", `null` means "loaded, none selected".
  const [activeId, setActiveId] = useState(undefined);

  const [showNewDynasty, setShowNewDynasty] = useState(false);
  const [newName, setNewName] = useState("");
  const [newStartYear, setNewStartYear] = useState(DEFAULT_DYNASTY_START_YEAR);
  const [newErr, setNewErr] = useState("");
  const [hasAnySeasons, setHasAnySeasons] = useState(false);
  const [importRevision, setImportRevision] = useState(0);

  const [showDynastyActions, setShowDynastyActions] = useState(false);
  const [showDynastyManager, setShowDynastyManager] = useState(false);
  const [selectedDynasty, setSelectedDynasty] = useState(null);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletingDynasty, setDeletingDynasty] = useState(false);
  const [deleteBlocked, setDeleteBlocked] = useState(false);
  const [clearingStorage, setClearingStorage] = useState(false);

  const activeDynasty = useMemo(
    () => (dynasties || []).find((d) => d.id === activeId) || null,
    [dynasties, activeId]
  );
  const otherDynasties = useMemo(
    () => (dynasties || []).filter((d) => d.id !== activeId),
    [dynasties, activeId]
  );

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

  const maintenance = useDatabaseMaintenance({ navigate, refresh });
  const source = useDynastyRefresh({ activeId, activeDynasty, clearingStorage, refresh, setImportRevision });
  const { showBackupModal } = maintenance;
  const { setFolderError } = source;
  const configuringActiveDynasty = selectedDynasty?.id === activeId;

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

  function openDynastyActions(d) {
    setShowDynastyManager(false);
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

  return {
    dynasties, activeId, activeDynasty, otherDynasties, clearingStorage, importRevision,
    showNewDynasty, setShowNewDynasty, newName, setNewName, newStartYear, setNewStartYear,
    newErr, hasAnySeasons, onCreateDynasty, openDynastyActions,
    showDynastyActions, setShowDynastyActions, showDynastyManager, setShowDynastyManager,
    selectedDynasty, configuringActiveDynasty, loadDynasty,
    showDeleteConfirm, setShowDeleteConfirm, askDeleteDynasty, confirmDeleteDynasty,
    deletingDynasty, deleteBlocked, setDeleteBlocked, source, maintenance,
  };
}
