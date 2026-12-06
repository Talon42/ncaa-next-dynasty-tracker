import { useEffect, useState } from "react";
import { importSeasonBatch } from "../csvImport";
import {
  canSelectDynastyFolder,
  decodeDynastySource,
  getDynastySource,
  readDynastySource,
  selectDynastySource,
} from "../dynastySource";

export default function ImportDynasty({ dynasty, onClose, onImported }) {
  const [source, setSource] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const supported = canSelectDynastyFolder();
  const dynastyId = dynasty?.id;

  useEffect(() => {
    if (!dynastyId) return;
    let active = true;
    getDynastySource(dynastyId)
      .then((stored) => {
        if (active) setSource(stored);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [dynastyId]);

  async function chooseFolder() {
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const selected = await selectDynastySource(dynastyId);
      if (selected) setSource(selected);
    } catch (err) {
      if (err.name !== "AbortError") setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function importDynasty() {
    setBusy(true);
    setError("");
    try {
      setStatus("Reading the saved dynasty...");
      const buffer = await readDynastySource(source);
      setStatus("Decoding the save and checking the season...");
      const { files, progress, deferred } = await decodeDynastySource(buffer);
      setStatus("Validating and updating the archive...");
      const result = await importSeasonBatch({
        dynastyId,
        files: files?.map(({ name, type, text }) => new File([text], name, { type })),
        options: { dynastyProgress: { ...progress, deferred } },
      });
      setStatus("Refreshing the tracker...");
      await onImported(result);
    } catch (err) {
      setStatus("");
      setError(err.message || String(err));
    } finally {
      setBusy(false);
    }
  }

  if (!dynasty) return <p className="kicker">Select a dynasty to import its save.</p>;

  const last = dynasty.lastDynastyImport;
  return (
    <div className="importModal">
      <p className="kicker importDescription">
        <strong>{dynasty.name}</strong> · Starts in {dynasty.startYear}
      </p>
      <p className="kicker importDescription">
        Select the individual dynasty save folder inside your PCSX2 folder memory card. Save in-game before importing. If PCSX2 locks the save, close it before retrying.
      </p>
      <p className="kicker">
        {loading ? "Loading folder connection..." : source ? "Folder: " + source.name : "No dynasty folder selected."}
      </p>
      <p className="kicker">
        {last ? (
          <>Last successful import: {last.seasonYear} · {last.week === 0 ? "Preseason" : "Week " + last.week} · {new Date(last.importedAt).toLocaleString()}</>
        ) : "No successful folder imports yet."}
      </p>
      {!supported && (
        <p className="kicker backupError">Folder access requires the desktop app or a supported browser such as Chrome or Edge on HTTPS or localhost.</p>
      )}
      {error && <p className="kicker backupError" role="alert">{error}</p>}
      {status && (
        <div role="status">
          <div className="loadingSpinner" aria-hidden="true" />
          <p className="kicker">{status}</p>
        </div>
      )}
      <div className="importActions">
        {onClose && <button onClick={onClose} disabled={busy}>Close</button>}
        <button onClick={chooseFolder} disabled={!supported || loading || busy}>Select Dynasty Folder</button>
        <button className="primary" onClick={importDynasty} disabled={!supported || !source || loading || busy}>
          Import Dynasty
        </button>
      </div>
    </div>
  );
}
