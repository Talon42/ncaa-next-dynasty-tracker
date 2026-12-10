import { useEffect, useState } from "react";
import ProfilePageModal from "../../components/modals/ProfilePageModal";
import BrandedProfileHeader from "../../components/football/BrandedProfileHeader";
import RecruitingStars from "../../components/football/RecruitingStars";
import RecruitingClassInfo from "../../components/football/RecruitingClassInfo";
import Player from "../players/Player";
import { RatingRow } from "../players/PlayerRatings";
import { resolveTransferPlayerUid } from "./transferPlayerIdentity";
import { InterestedTeamLogo } from "./RecruitingTables";
import { pickTeamAccentColor } from "../../services/teamColorService";

const FULL_INTEREST_SCORE = 2100; // Committed recruits use this score in the sampled saves.
const RECRUIT_RATING_ROWS = [
  ["SPD", "PSPD"], ["STR", "PSTR"], ["AWR", "PAWR"], ["AGI", "PAGI"], ["ACC", "PACC"],
  ["CTH", "PCTH"], ["CAR", "PCAR"], ["JMP", "PJMP"], ["BTK", "PBTK"], ["TAK", "PTAK"],
  ["THP", "PTHP"], ["THA", "PTHA"], ["PBK", "PPBK"], ["RBK", "PRBK"], ["KPW", "PKPR"],
  ["KAC", "PKAC"], ["STA", "PSTA"],
];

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

function RecruitProfileDetails({ recruit }) {
  const hometown = [recruit.city, recruit.state].filter(Boolean).join(", ");
  const transferFrom = recruit.transfer
    ? recruit.transferFromName ? `Transfer from ${recruit.transferFromName}` : "Transfer"
    : "";
  const details = [
    { key: "physical", values: [recruit.positionName, recruit.heightLabel, recruit.weightLabel] },
    { key: "archetype", values: [recruit.tendency, hometown] },
    ...(transferFrom ? [{ key: "transfer", values: [transferFrom] }] : []),
  ].map((line) => ({ ...line, values: line.values.filter(Boolean) })).filter((line) => line.values.length);

  return <>
    {details.map((line) => (
      <div className="brandedProfileMeta" key={line.key}>
        {line.values.map((value, valueIndex) => <span key={valueIndex}>{value}</span>)}
      </div>
    ))}
    {recruit.committed && (
      <span className="profileScreenReaderOnly">
        Commitment: {recruit.commitment || "Committed"}{recruit.committedTeamName ? ` to ${recruit.committedTeamName}` : ""}
      </span>
    )}
  </>;
}

function RecruitProfileStatus({ recruit }) {
  const overall = Number.isInteger(recruit.overallRating) && recruit.overallRating >= 0 && recruit.overallRating <= 99
    ? recruit.overallRating : null;
  const classYear = Number.isInteger(recruit.classYear) ? recruit.classYear
    : Number.isInteger(Number(recruit.seasonYear)) ? Number(recruit.seasonYear) + 1 : null;
  const classInfo = <RecruitingClassInfo nationalRank={recruit.transfer ? null : recruit.nationalRank}
    positionRank={recruit.transfer ? null : recruit.positionRank}
    positionName={recruit.transfer ? "" : recruit.positionName} classYear={classYear} />;
  return (
    <div className="recruitProfileStatus" role="group" aria-label="Recruit status">
      {recruit.committed && overall != null && (
        <div className="playerProfileOverallRating" title={`Overall rating ${overall}`}
          aria-label={`Overall rating ${overall} out of 99`}>
          <div className="playerProfileOverallValue">{overall}</div>
          <div className="playerProfileOverallLabel">OVR</div>
          <RecruitingStars count={recruit.stars} profile title={recruit.stars == null
            ? undefined : `Recruiting caliber: ${recruit.stars} star${recruit.stars === 1 ? "" : "s"}`} />
          {classInfo}
        </div>
      )}
      {(!recruit.committed || overall == null) && (recruit.stars != null || classYear != null) && (
        <div className="recruitProfileStarStatus">
          <RecruitingStars count={recruit.stars} profile title={`Recruiting caliber: ${recruit.stars} star${recruit.stars === 1 ? "" : "s"}`} />
          {classInfo}
        </div>
      )}
      {!recruit.committed && (recruit.stageName || recruit.commitment) && (
        <div className="recruitProfileStageCommitment">
          {recruit.stageName ? <span>{recruit.stageName}</span> : null}
          {recruit.commitment ? (
            <p>
              <span>{recruit.commitment}</span>
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}

function RecruitRatings({ recruit, positionRatingMeans, teamAccentHex }) {
  if (!recruit.committed) return null;
  const rows = RECRUIT_RATING_ROWS.filter(([, field]) => Number.isInteger(recruit.ratings?.[field])
    && recruit.ratings[field] >= 0 && recruit.ratings[field] <= 99);
  const middle = Math.ceil(rows.length / 2);
  const columns = [rows.slice(0, middle), rows.slice(middle)];
  const means = positionRatingMeans?.get(recruit.position) ?? {};
  return (
    <section className="recruitRatingSection" aria-label="Recruit ratings">
      {rows.length ? (
        <div className="recruitRatingColumns">
          {columns.map((column, index) => <div className="recruitRatingColumn" key={index}>
          {column.map(([label, field]) => <RatingRow key={field} label={label}
            value={recruit.ratings[field]}
            meanValue={Number.isFinite(means[field]) ? means[field] : undefined}
            accentHex={teamAccentHex} />)}
          </div>)}
        </div>
      ) : <p className="muted">Rating data is unavailable for this recruit.</p>}
    </section>
  );
}

function RecruitProfileHeader({ recruit }) {
  const status = <RecruitProfileStatus recruit={recruit} />;
  const identity = (
    <>
      {recruit.committed ? (
        recruit.committedTeamName ? <p className="brandedProfileSchoolContext">{recruit.committedTeamName}</p> : null
      ) : <p className="pageHeaderContext">Recruit Profile</p>}
      <h2 id="recruit-profile-name" className={recruit.committed ? "brandedProfileName" : "recruitProfileName"}>
        {recruit.name}
      </h2>
      <RecruitProfileDetails recruit={recruit} />
    </>
  );

  return recruit.committed ? (
    <div className="recruitProfileHeaderContainer">
      <BrandedProfileHeader
        variant="compact"
        fallbackLogo={false}
        teamName={recruit.committedTeamName}
        logoUrl={recruit.committedTeamLogoUrl}
        logoAlt={recruit.committedTeamName}
        identity={identity}
        status={status}
      />
    </div>
  ) : (
    <div className="recruitProfileHeaderContainer">
      <header className="recruitEditorialHeader">
        <div className="recruitProfileIdentity">{identity}</div>
        {status}
      </header>
    </div>
  );
}

export default function RecruitProfile({ dynastyId, recruit, positionRatingMeans, onClose }) {
  const [activeTab, setActiveTab] = useState("recruiting");
  const [teamAccentHex, setTeamAccentHex] = useState(null);
  const [transferPlayerUid, setTransferPlayerUid] = useState(null);
  const [playerLookupComplete, setPlayerLookupComplete] = useState(!recruit.transfer);

  useEffect(() => {
    if (!recruit.committed || !recruit.committedTeamName) {
      setTeamAccentHex(null);
      return undefined;
    }
    let active = true;
    pickTeamAccentColor(recruit.committedTeamName).then((color) => {
      if (active) setTeamAccentHex(color);
    }).catch(() => {
      if (active) setTeamAccentHex(null);
    });
    return () => { active = false; };
  }, [recruit.committed, recruit.committedTeamName]);

  function handleTabKeyDown(event) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const tabs = [...event.currentTarget.parentElement.querySelectorAll('[role="tab"]')];
    const activeIndex = tabs.indexOf(event.currentTarget);
    const nextIndex = event.key === "Home" ? 0
      : event.key === "End" ? tabs.length - 1
        : (activeIndex + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length;
    const nextTab = tabs[nextIndex];
    setActiveTab(nextTab.dataset.tab);
    nextTab.focus();
  }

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
      size={recruit.transfer ? "expanded" : "recruit"} onClose={onClose}>
      <div className="recruitProfileContent">
      {(!recruit.transfer || activeTab === "recruiting") && <RecruitProfileHeader recruit={recruit} />}
      {recruit.transfer && (
        <div className="recruitProfileTabs" role="tablist" aria-label="Transfer profile sections">
          <button id="transfer-recruiting-tab" type="button" role="tab" data-tab="recruiting"
            tabIndex={activeTab === "recruiting" ? 0 : -1} aria-selected={activeTab === "recruiting"}
            aria-controls="transfer-recruiting-panel" className={`toggleBtn${activeTab === "recruiting" ? " primary" : ""}`}
            onClick={() => setActiveTab("recruiting")} onKeyDown={handleTabKeyDown}>Recruiting</button>
          <button id="transfer-player-tab" type="button" role="tab" data-tab="player"
            tabIndex={activeTab === "player" ? 0 : -1} aria-selected={activeTab === "player"}
            aria-controls="transfer-player-panel" className={`toggleBtn${activeTab === "player" ? " primary" : ""}`}
            onClick={() => setActiveTab("player")} onKeyDown={handleTabKeyDown}>Player Profile</button>
        </div>
      )}
      {(!recruit.transfer || activeTab === "recruiting") && <div id="transfer-recruiting-panel"
        role={recruit.transfer ? "tabpanel" : undefined}
        aria-labelledby={recruit.transfer ? "transfer-recruiting-tab" : undefined}>
      {!recruit.committed && (
        <>
          <h3 className="profileSectionTitle">Interested Teams</h3>
          {recruit.schools.length === 0 ? <p className="muted">No teams listed.</p> : (
            <div className="tableWrap" tabIndex={0}>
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
            </div>
          )}
        </>
      )}
      <RecruitRatings recruit={recruit} positionRatingMeans={positionRatingMeans} teamAccentHex={teamAccentHex} />
      </div>}
      {recruit.transfer && activeTab === "player" && (
        <div id="transfer-player-panel" role="tabpanel" aria-labelledby="transfer-player-tab" className="recruitTransferPlayerPanel">
          {!playerLookupComplete ? <p className="muted">Looking for historical player data…</p>
            : transferPlayerUid ? <Player playerUid={transferPlayerUid} dynastyId={dynastyId} />
              : <p className="muted">Historical player data is unavailable. Recruiting information remains available in the Recruiting tab.</p>}
        </div>
      )}
      </div>
    </ProfilePageModal>
  );
}
