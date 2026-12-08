import { formatDynastyWeek } from "../import/dynastyProgress";
import Modal from "./DynastyModal";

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

export default function DynastyRefreshDialog({ activeDynasty, openDynastyActions, source }) {
  const { activeSource, folderAccessSupported, dynastyRefresh, setDynastyRefresh } = source;
  return dynastyRefresh ? (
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
  ) : null;
}
