import { useState } from "react";
import { db } from "../database/db";
import {
  exportDatabase,
  getImportPreview,
  importDatabase,
  validateBackupPayload,
} from "../database/backup";

export default function useDatabaseMaintenance({ navigate, refresh }) {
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

  function openBackup() {
    resetImportState();
    setShowBackupModal(true);
  }

  function closeBackup() {
    setShowBackupModal(false);
    resetImportState();
  }

  return {
    showBackupModal, openBackup, closeBackup,
    showOptimizeModal, setShowOptimizeModal, optimizeBusy, optimizeBlocked, setOptimizeBlocked,
    optimizeErr, optimizeDatabase,
    importPayload, importPreview, importErr, importStatus, importBusy, importFileName,
    onExportDatabase, onSelectBackupFile, onImportDatabase,
  };
}
