import ModalOverlay from "../components/modals/ModalOverlay";
import Modal from "./DynastyModal";

export default function DatabaseMaintenanceDialogs({ maintenance }) {
  const {
    showBackupModal, closeBackup, showOptimizeModal, setShowOptimizeModal, optimizeBusy,
    optimizeBlocked, setOptimizeBlocked, optimizeErr, optimizeDatabase,
    importPayload, importPreview, importErr, importStatus, importBusy, importFileName,
    onExportDatabase, onSelectBackupFile, onImportDatabase,
  } = maintenance;

  return (
    <>
      {optimizeBusy && (
        <ModalOverlay ariaLabel="Optimizing database">
          <div className="card modalCard progressModal" style={{ "--dialog-width": "420px" }} role="status">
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
          <p role="alert">
            The database could not be rebuilt because another tab or window is still using it.
          </p>
          <p className="kicker">
            Close other tabs for this app and try again.
          </p>
        </Modal>
      )}

      {/* Backup Modal */}
      {showBackupModal && (
        <Modal title="Import / Export" onClose={closeBackup}>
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
                <div className="kicker backupError" role="alert">{importErr}</div>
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
              {optimizeErr ? <div className="kicker backupError" role="alert">{optimizeErr}</div> : null}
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
    </>
  );
}
