import ModalOverlay from "../components/modals/ModalOverlay";
import { formatDynastyWeek } from "../import/dynastyProgress";
import DatabaseMaintenanceDialogs from "./DatabaseMaintenanceDialogs";
import Modal from "./DynastyModal";
import DynastyRefreshDialog from "./DynastyRefreshDialog";
import { FOLDER_ACCESS_REQUIRED } from "./useDynastyRefresh";

export default function DynastyDialogs({ dynasty }) {
  const {
    showNewDynasty, setShowNewDynasty, newName, setNewName, newStartYear, setNewStartYear,
    newErr, hasAnySeasons, onCreateDynasty, activeDynasty, openDynastyActions,
    showDynastyActions, setShowDynastyActions, selectedDynasty, configuringActiveDynasty, loadDynasty,
    showDeleteConfirm, setShowDeleteConfirm, askDeleteDynasty, confirmDeleteDynasty,
    deletingDynasty, deleteBlocked, setDeleteBlocked, source, maintenance,
  } = dynasty;
  const { activeSource, folderAccessSupported, selectingFolder, folderError, changeDynastyFolder } = source;

  return (
    <>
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
                  onClick={maintenance.openBackup}
                >
                  Load Backup
                </button>
              </div>
            ) : null}
          </div>
        </Modal>
      )}

      <DynastyRefreshDialog activeDynasty={activeDynasty} openDynastyActions={openDynastyActions} source={source} />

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

      <DatabaseMaintenanceDialogs maintenance={maintenance} />
    </>
  );
}
