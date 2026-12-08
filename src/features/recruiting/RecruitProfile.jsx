import { useEffect, useState } from "react";
import ProfilePageModal from "../../components/modals/ProfilePageModal";
import Player from "../players/Player";
import { resolveTransferPlayerUid } from "./transferPlayerIdentity";
import { InterestedTeamLogo, Stars } from "./RecruitingTables";

const FULL_INTEREST_SCORE = 2100; // Committed recruits use this score in the sampled saves.

function InterestBar({ score, team }) {
  if (!Number.isFinite(score)) return <span className="muted">Unavailable</span>;

  const value = Math.max(0, Math.min(score, FULL_INTEREST_SCORE));
  return (
    <div className="recruitInterestBar" role="meter" aria-label={`${team} interest`}
      aria-valuemin={0} aria-valuemax={FULL_INTEREST_SCORE} aria-valuenow={value}
      style={{ "--interest": value / FULL_INTEREST_SCORE }}>
      <div className="recruitInterestFill" aria-hidden="true" />
    </div>
  );
}

export default function RecruitProfile({ dynastyId, recruit, onClose }) {
  const [activeTab, setActiveTab] = useState("recruiting");
  const [transferPlayerUid, setTransferPlayerUid] = useState(null);
  const [playerLookupComplete, setPlayerLookupComplete] = useState(!recruit.transfer);

  useEffect(() => {
    if (!recruit.transfer || !dynastyId) {
      setTransferPlayerUid(null);
      setPlayerLookupComplete(true);
      return undefined;
    }
    let active = true;
    setTransferPlayerUid(null);
    setPlayerLookupComplete(false);
    resolveTransferPlayerUid(dynastyId, recruit)
      .then((uid) => {
        if (!active) return;
        setTransferPlayerUid(uid);
        setPlayerLookupComplete(true);
      })
      .catch(() => {
        if (active) setPlayerLookupComplete(true);
      });
    return () => { active = false; };
  }, [dynastyId, recruit]);

  return (
    <ProfilePageModal title={`${recruit.name} recruit profile`}
      size={recruit.transfer ? "expanded" : "compact"} onClose={onClose}>
      <div className="recruitProfileContent" aria-labelledby="recruit-profile-name">
      <header>
        <h2 id="recruit-profile-name">{recruit.name}</h2>
        <p className="kicker">{[recruit.positionName, recruit.tendency, recruit.city, recruit.state].filter(Boolean).join(" · ")}</p>
        {(recruit.heightLabel || recruit.weightLabel) && (
          <p className="kicker">{[recruit.heightLabel, recruit.weightLabel].filter(Boolean).join(" · ")}</p>
        )}
        <Stars count={recruit.stars} />
        {Number.isInteger(recruit.positionRank) && <p className="kicker">Position rank: #{recruit.positionRank}</p>}
        {recruit.transfer && <p className="kicker">{recruit.transferFromName ? `Transfer from ${recruit.transferFromName}` : "Transfer"}</p>}
        {recruit.committed && recruit.committedTeamLogoUrl && (
          <img className="teamLogo recruitCommittedTeamLogo" src={recruit.committedTeamLogoUrl} alt=""
            aria-hidden="true" onError={(event) => { event.currentTarget.style.display = "none"; }} />
        )}
        <p>{recruit.committed ? recruit.commitment : `${recruit.stageName} · ${recruit.commitment}`}</p>
      </header>
      {recruit.transfer && (
        <div className="recruitProfileTabs" role="tablist" aria-label="Transfer profile sections">
          <button type="button" role="tab" aria-selected={activeTab === "recruiting"}
            aria-controls="transfer-recruiting-panel" className={`toggleBtn${activeTab === "recruiting" ? " primary" : ""}`}
            onClick={() => setActiveTab("recruiting")}>Recruiting</button>
          <button type="button" role="tab" aria-selected={activeTab === "player"}
            aria-controls="transfer-player-panel" className={`toggleBtn${activeTab === "player" ? " primary" : ""}`}
            onClick={() => setActiveTab("player")}>Player Profile</button>
        </div>
      )}
      {(!recruit.transfer || activeTab === "recruiting") && <div id="transfer-recruiting-panel" role={recruit.transfer ? "tabpanel" : undefined}>
      {!recruit.committed && (
        <>
          <h3>Interested Teams</h3>
          {recruit.schools.length === 0 ? <p className="muted">No teams listed.</p> : (
            <table className="table">
              <thead><tr><th scope="col">Team</th><th scope="col">Interest</th></tr></thead>
              <tbody>
                {recruit.schools.map(({ tgid, name, score, logoUrl }, index) => (
                  <tr key={`${tgid}-${index}`}>
                    <td>
                      <div className="recruitInterestTeam">
                        {logoUrl && <img className="teamLogo recruitInterestLogo" src={logoUrl} alt="" aria-hidden="true"
                          onError={(event) => { event.currentTarget.style.display = "none"; }} />}
                        <span>{name}</span>
                      </div>
                    </td>
                    <td className="recruitInterestCell">
                      <div className="recruitInterestStatus">
                        <InterestBar score={score} team={name} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
      </div>}
      {recruit.transfer && activeTab === "player" && (
        <div id="transfer-player-panel" role="tabpanel" className="recruitTransferPlayerPanel">
          {!playerLookupComplete ? <p className="muted">Looking for historical player data…</p>
            : transferPlayerUid ? <Player playerUid={transferPlayerUid} dynastyId={dynastyId} />
              : <p className="muted">Historical player data is unavailable. Recruiting information remains available in the Recruiting tab.</p>}
        </div>
      )}
      </div>
    </ProfilePageModal>
  );
}
