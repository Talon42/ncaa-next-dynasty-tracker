import { useEffect, useState } from "react";
import { loadTeamLogo } from "../services/logoService";
import Modal from "./DynastyModal";

function dynastySummary(item) {
  const status = item.loadedSaveStatus;
  const imported = item.lastDynastyImport;
  const year = status?.seasonYear ?? imported?.seasonYear;
  const phase = status?.label ?? (imported ? `Week ${imported.week}` : "Awaiting first import");
  const record = status?.record ? `${status.record} record` : "Record unavailable";
  return [year, phase, record].filter(Boolean).join(" · ");
}

function DynastyRowLogo({ item }) {
  const [url, setUrl] = useState("");
  const tgid = item.loadedSaveStatus?.userTeamIds?.[0];
  useEffect(() => {
    let alive = true;
    if (!tgid) { setUrl(""); return () => { alive = false; }; }
    loadTeamLogo(item.id, Number(tgid)).then((logo) => { if (alive) setUrl(logo?.url || ""); }).catch(() => {});
    return () => { alive = false; };
  }, [item.id, tgid]);
  return url ? <img className="dynastyManagerLogo" src={url} alt="" />
    : <div className="dynastyManagerLogo" aria-hidden="true">🏈</div>;
}

export default function DynastyManager({ dynasty }) {
  const { showDynastyManager, setShowDynastyManager, dynasties, activeId, openDynastyActions,
    setShowNewDynasty, loadDynasty, maintenance } = dynasty;
  if (!showDynastyManager) return null;

  return (
    <Modal title="Manage Dynasties" maxWidth={640} onClose={() => setShowDynastyManager(false)}>
      <section className="dynastyManagerSection">
        <div className="dynastyManagerSectionHeading">
          <h3>Saved Dynasties</h3>
          <button className="primary" onClick={() => { setShowDynastyManager(false); setShowNewDynasty(true); }}>+ New Dynasty</button>
        </div>
        <div className="dynastyManagerList">
          {(dynasties || []).map((item) => {
            const isActive = item.id === activeId;
            return (
              <article key={item.id} className={`dynastyManagerRow${isActive ? " isActive" : ""}`}>
                <div className="dynastyManagerIdentity">
                  <DynastyRowLogo item={item} />
                  <div className="dynastyManagerText">
                    <strong title={item.name}>{item.name}</strong>
                    <span>{dynastySummary(item)}</span>
                  </div>
                </div>
                {isActive ? <span className="dynastyManagerActive">Active</span> : (
                  <button className="sidebarBtn" onClick={() => loadDynasty(item.id)}>Load</button>
                )}
                <button className="dynastyManagerSettings" type="button" aria-label={`Settings for ${item.name}`} title="Dynasty Options"
                  onClick={() => openDynastyActions(item)}>⚙</button>
              </article>
            );
          })}
          {dynasties?.length === 0 && <p className="kicker">No saved dynasties yet. Create one to get started.</p>}
        </div>
      </section>
      <section className="dynastyManagerSection databaseManagementSection">
        <h3>Database Management</h3>
        <div className="dynastyManagerDatabaseActions">
          <button className="sidebarBtn" onClick={() => { setShowDynastyManager(false); maintenance.openBackup(); }}>Import / Export</button>
          <button className="sidebarBtn" onClick={() => { setShowDynastyManager(false); maintenance.setShowOptimizeModal(true); }}>Optimize Database</button>
        </div>
      </section>
    </Modal>
  );
}
