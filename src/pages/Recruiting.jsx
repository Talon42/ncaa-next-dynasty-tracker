import { useEffect, useRef, useState } from "react";
import { archetypeLabelFromPposAndPten } from "../archetype";
import { loadTeamAbbreviationIndex, matchTeamAbbreviation } from "../abbreviationService";
import { db } from "../db";
import { getConferenceName } from "../conferences";
import { loadHometownLookup } from "../hometownService";
import { loadTeamLogos } from "../logoService";
import HeaderLogo from "../components/HeaderLogo";
import { formatHeight, formatWeight } from "../playerMeasurements";
import { positionLabel } from "../playerStatsUtils";
import Player from "./Player";
import {
  adjustedRecruitOverall,
  normalizeOffseasonRecruitInterests,
  recruitPositionGroup,
  recruitStageLabel,
  recruitStars,
} from "../recruiting";
import {
  dynastySeasonToRecruitingClassYear,
  recruitingClassToDynastySeason,
  recruitingRankingLookupYears,
  recruitingRankingStoredYearToClassYear,
} from "../recruitingClassYear";
import { resolveTransferPlayerUid } from "../transferPlayerIdentity";

const PAGE_SIZE = 50;
const FULL_INTEREST_SCORE = 2100; // Committed recruits use this score in the sampled saves.
const RECRUIT_SORT_COLUMNS = [
  ["rank", "Rank"], ["name", "Name"], ["position", "Pos"], ["height", "Height"],
  ["weight", "Weight"], ["caliber", "Caliber"], ["tendency", "Tendency"],
  ["hometown", "Hometown"], ["state", "State"], ["interestedTeams", "Interested Teams"],
  ["stage", "Stage"], ["commitment", "Commitment"],
];
const CLASS_RANKING_COLUMNS = [
  ["rank", "Rank"], ["school", "School"], ["totalCommitments", "Commits"],
  ["fiveStarCommitments", "5 Star"], ["fourStarCommitments", "4 Star"],
  ["threeStarCommitments", "3 Star"], ["twoStarCommitments", "2 Star"],
  ["oneStarCommitments", "1 Star"], ["classAverageHundredths", "Average"],
  ["recruitingPointsHundredths", "Points"],
];

function recruitSortValue(recruit, key) {
  return ({
    rank: recruit.rank,
    name: recruit.name,
    position: recruit.positionName,
    height: recruit.height,
    weight: recruit.weight,
    caliber: recruit.stars,
    tendency: recruit.tendency,
    hometown: recruit.city,
    state: recruit.state,
    interestedTeams: recruit.committed ? "" : recruit.schools.map((team) => team.abbreviation).join(", "),
    stage: recruit.stageName,
    commitment: recruit.commitment,
  })[key];
}

function Stars({ count }) {
  return count == null ? "—" : (
    <span className="recruitStars" aria-label={`${count} out of 5 stars`} role="img">
      {"★".repeat(count)}
    </span>
  );
}

function InterestedTeamLogo({ team }) {
  const [failed, setFailed] = useState(false);
  if (failed || !team.logoUrl) {
    return <span className="recruitInterestedTeamFallback" title={team.name}>{team.abbreviation}</span>;
  }
  return <img className="recruitInterestedTeamLogo" src={team.logoUrl} alt={team.name} title={team.name}
    loading="lazy" onError={() => setFailed(true)} />;
}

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

function decorateRecruit(recruit, stageName, { offseasonRecord = false, teamById, hometowns, eligibleTeamIds = new Set(teamById.keys()) }) {
  const interestedTeams = offseasonRecord
    ? normalizeOffseasonRecruitInterests(recruit.interestedTeams, eligibleTeamIds)
    : recruit.interestedTeams;
  const schools = interestedTeams.map(({ tgid, score }) => {
    const team = teamById.get(tgid);
    return {
      tgid,
      score,
      name: team?.name || `Team ${tgid}`,
      abbreviation: team?.abbreviation || tgid,
      cgid: team?.cgid ?? null,
      logoUrl: team?.logoUrl || "",
    };
  });
  const committedTeam = recruit.committedTeamId ? teamById.get(recruit.committedTeamId) : schools[0];
  const committedTeamName = committedTeam?.name || (recruit.committedTeamId ? `Team ${recruit.committedTeamId}` : null);
  return {
    ...recruit,
    name: [recruit.firstName, recruit.lastName].filter(Boolean).join(" ") || `Recruit #${recruit.prid}`,
    positionName: recruit.athlete ? "ATH" : recruit.position == null ? "" : positionLabel(recruit.position),
    tendency: recruit.pten == null ? null : archetypeLabelFromPposAndPten(recruit.position, recruit.pten),
    heightLabel: formatHeight(recruit.height),
    weightLabel: formatWeight(recruit.weight),
    city: hometowns.cityByIndex.get(recruit.hometownId),
    state: hometowns.stateById.get(recruit.stateId),
    stars: offseasonRecord ? recruit.stars ?? null : recruit.stars ?? recruitStars(recruit.overall),
    positionRank: offseasonRecord && Number.isInteger(recruit.positionRank) && recruit.positionRank >= 0
      ? recruit.positionRank + 1
      : null,
    stageName,
    commitment: recruit.committed ? `Committed${committedTeamName ? ` to ${committedTeamName}` : ""}` : "Uncommitted",
    committedTeamName: committedTeamName || "",
    committedTeamId: committedTeam?.tgid ?? recruit.committedTeamId ?? null,
    committedConferenceId: committedTeam?.cgid ?? null,
    committedTeamLogoUrl: committedTeam?.logoUrl || "",
    transferFromName: teamById.get(recruit.transferFrom)?.name,
    schools,
  };
}

function rankOffseasonProspects(prospects) {
  const derivedPositionRanks = new Map();
  const positionGroups = new Set(prospects.map((recruit) => recruitPositionGroup(recruit.position)).filter((group) => group >= 0));
  for (const group of positionGroups) {
    for (const transfer of [false, true]) {
      const players = prospects.filter((recruit) => recruitPositionGroup(recruit.position) === group && recruit.transfer === transfer)
        .sort((a, b) => adjustedRecruitOverall(b) - adjustedRecruitOverall(a)
          || a.name.localeCompare(b.name) || a.prid - b.prid);
      players.forEach((recruit, index) => {
        derivedPositionRanks.set(`${transfer}:${recruit.prid}`, recruit.positionRank ?? index + 1);
      });
    }
  }
  return prospects.map((recruit) => ({
    ...recruit,
    positionRank: derivedPositionRanks.get(`${recruit.transfer}:${recruit.prid}`) ?? recruit.positionRank,
  })).sort((a, b) => (b.stars ?? -1) - (a.stars ?? -1)
    || adjustedRecruitOverall(b) - adjustedRecruitOverall(a)
    || (a.positionRank ?? Number.MAX_SAFE_INTEGER) - (b.positionRank ?? Number.MAX_SAFE_INTEGER)
    || a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" })
    || a.prid - b.prid);
}

function buildRecruitTeamMap(recruitingTeams, seasonTeams, teamLogoRows, overrideRows, abbreviations) {
  const seasonTeamById = new Map(seasonTeams.map((team) => [String(team.tgid), team]));
  const logoByTgid = new Map(teamLogoRows.map((row) => [String(row.tgid), row.url]));
  const overrideByTgid = new Map(overrideRows.map((row) => [String(row.tgid), row.url]));
  return new Map(recruitingTeams.map((team) => {
    const tgid = String(team.tgid);
    const seasonTeam = seasonTeamById.get(tgid);
    return [tgid, {
      tgid,
      name: team.tdna || team.tmna,
      abbreviation: matchTeamAbbreviation(team.tdna, abbreviations) || team.tmab || team.tdna,
      cgid: team.cgid ?? seasonTeam?.cgid ?? null,
      logoUrl: overrideByTgid.get(tgid) || logoByTgid.get(tgid) || "",
    }];
  }));
}

function RecruitClassProfile({ dynastyId, classRecord, offseasonRecruiting, onClose }) {
  const dialog = useRef(null);
  const [prospects, setProspects] = useState(null);
  const [sortKey, setSortKey] = useState(null);
  const [sortDir, setSortDir] = useState("asc");
  const sourceYear = recruitingClassToDynastySeason(classRecord.seasonYear);
  const prospectColumns = [
    ["name", "Name"], ["positionName", "Position"], ["heightLabel", "Height"], ["weightLabel", "Weight"],
    ["stars", "Caliber"], ["city", "Hometown"], ["state", "State"],
  ];

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  useEffect(() => {
    if (!dynastyId || !Number.isFinite(sourceYear)) return undefined;
    let active = true;
    setProspects(null);
    Promise.all([
      db.recruits.where("[dynastyId+seasonYear]").equals([dynastyId, sourceYear]).toArray(),
      db.offseasonRecruits.where("[dynastyId+seasonYear]").equals([dynastyId, sourceYear]).toArray(),
      db.teamSeasons.where("[dynastyId+seasonYear]").equals([dynastyId, sourceYear]).toArray(),
      loadTeamLogos(dynastyId),
      db.logoOverrides.where({ dynastyId }).toArray(),
      loadHometownLookup(),
      loadTeamAbbreviationIndex(),
    ]).then(([inSeasonRecords, offseasonRecords, seasonTeams, logoRows, overrideRows, hometowns, abbreviations]) => {
      if (!active) return;
      const recruitingTeams = offseasonRecruiting?.[sourceYear]?.teams ?? seasonTeams;
      const teamById = buildRecruitTeamMap(recruitingTeams, seasonTeams, logoRows, overrideRows, abbreviations);
      const eligibleTeamIds = new Set(teamById.keys());
      const recordsById = new Map(inSeasonRecords.map((recruit) => [String(recruit.prid), {
        recruit: { ...recruit, transfer: false },
        offseasonRecord: false,
      }]));
      for (const recruit of offseasonRecords) {
        const key = String(recruit.prid);
        const previous = recordsById.get(key);
        recordsById.set(key, {
          recruit: {
            ...previous?.recruit,
            ...recruit,
            committed: Boolean(previous?.recruit.committed || recruit.committed),
            committedTeamId: recruit.committedTeamId ?? previous?.recruit.committedTeamId,
            interestedTeams: recruit.interestedTeams?.length
              ? recruit.interestedTeams
              : previous?.recruit.interestedTeams ?? [],
          },
          offseasonRecord: true,
        });
      }
      const ranked = rankOffseasonProspects([...recordsById.values()].map(({ recruit, offseasonRecord }) => decorateRecruit(
        recruit,
        recruit.inSeason ? recruitStageLabel(recruit) : "Offseason",
        { offseasonRecord, teamById, hometowns, eligibleTeamIds },
      )));
      const committed = ranked.filter((recruit) => recruit.committed
        && String(recruit.committedTeamId) === String(classRecord.tgid));
      setProspects({ rows: committed, boardCount: recordsById.size });
    }).catch(() => {
      if (active) setProspects({ rows: [], boardCount: 0, unavailable: true });
    });
    return () => { active = false; };
  }, [dynastyId, sourceYear, classRecord.tgid, offseasonRecruiting]);

  function dismiss() {
    dialog.current.close();
    onClose();
  }

  function closeOnBackdrop(event) {
    if (event.target !== dialog.current) return;
    const bounds = dialog.current.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dismiss();
  }

  function clickSort(key) {
    if (sortKey === key) setSortDir((current) => current === "asc" ? "desc" : "asc");
    else {
      setSortKey(key);
      setSortDir(key === "stars" ? "desc" : "asc");
    }
  }

  const sortedProspects = prospects?.rows ? [...prospects.rows].sort((a, b) => {
    if (!sortKey) return 0;
    const valueKey = ({ heightLabel: "height", weightLabel: "weight" })[sortKey] || sortKey;
    const first = a[valueKey];
    const second = b[valueKey];
    const comparison = typeof first === "number" && typeof second === "number"
      ? first - second
      : String(first ?? "").localeCompare(String(second ?? ""), undefined, { numeric: true, sensitivity: "base" });
    return comparison === 0 ? a.prid - b.prid : comparison * (sortDir === "asc" ? 1 : -1);
  }) : [];
  const stars = [
    [5, classRecord.fiveStarCommitments], [4, classRecord.fourStarCommitments],
    [3, classRecord.threeStarCommitments], [2, classRecord.twoStarCommitments],
    [1, classRecord.oneStarCommitments],
  ];

  return (
    <dialog className="card viewportCenteredModal recruitProfile recruitClassProfile" ref={dialog}
      aria-labelledby="recruit-class-school" onCancel={(event) => { event.preventDefault(); dismiss(); }} onClick={closeOnBackdrop}>
      <button type="button" className="modalIconClose recruitProfileClose" onClick={dismiss} aria-label="Close recruiting class" />
      <header className="playerProfileCompactHeader">
        <div className="playerProfileCompactLogo">
          {classRecord.logoUrl && <HeaderLogo src={classRecord.logoUrl} alt="" size={90} loading="eager" />}
        </div>
        <div className="playerProfileCompactDetails">
          <div className="playerProfileCompactIdentity"><h2 id="recruit-class-school">{classRecord.school}</h2></div>
          <div className="playerProfileCompactMeta">
            <span>{classRecord.seasonYear} Class</span>
            <span>{classRecord.totalCommitments} Commitments</span>
            <span>Average {(classRecord.classAverageHundredths / 100).toFixed(2)}</span>
            <span title={classRecord.overflowCorrected
              ? `Corrected by +327.68 from stored score ${(classRecord.originalRecruitingPointsHundredths / 100).toFixed(2)} after detecting a 15-bit RVRP overflow.`
              : undefined}>
              Points {(classRecord.recruitingPointsHundredths / 100).toFixed(2)}{classRecord.overflowCorrected ? "†" : ""}
            </span>
          </div>
          <div className="playerProfileCompactMeta playerProfileCompactSubmeta">
            {stars.map(([rating, count]) => (
              <span key={rating} aria-label={`${count} ${rating}-star commitments`}>
                <span className="recruitStars" aria-hidden="true">{"★".repeat(rating)}</span> {count}
              </span>
            ))}
          </div>
        </div>
        <div className="coachProfileHeaderStatus recruitClassRank" aria-label={`National rank ${classRecord.rank}`}>
          <strong>#{classRecord.rank}</strong><span className="kicker">NATIONAL RANK</span>
        </div>
      </header>
      <h3>Committed Prospects</h3>
      {prospects?.unavailable ? <p className="muted">Historical prospect records are unavailable for this class.</p>
        : !prospects ? <p className="muted" role="status">Loading committed prospects…</p>
          : !sortedProspects.length ? <p className="muted">No committed prospect records are available for this team and recruiting class.</p> : (
            <>
              {sortedProspects.length < classRecord.totalCommitments && (
                <p className="muted">Showing {sortedProspects.length} of {classRecord.totalCommitments} commitments; the historical prospect board is incomplete.</p>
              )}
              <div className="tableWrap statsTableWrap">
                <table className="table statsTable playerStatsTable teamRostersTable recruitingTable">
                  <colgroup>
                    <col className="playerStatsNameColWidth" />
                    <col className="playerStatsMetaCol" />
                    <col className="playerStatsMetaCol" />
                    <col className="playerStatsMetaCol" />
                    <col className="playerStatsMetaCol" />
                    <col className="playerStatsStatCol" />
                    <col className="playerStatsMetaCol" />
                  </colgroup>
                  <thead><tr>{prospectColumns.map(([key, label]) => (
                    <th key={key} scope="col" className={key === "name" ? "playerStatsNameCol" : ["positionName", "heightLabel", "weightLabel"].includes(key) ? "centerCol" : key === "stars" ? "statCol" : ""}
                      aria-sort={sortKey === key ? (sortDir === "asc" ? "ascending" : "descending") : "none"}
                      onClick={() => clickSort(key)} style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                      title={`Sort by ${label}`}>
                      {label.toUpperCase()}{sortKey === key ? (sortDir === "asc" ? " ↑" : " ↓") : ""}
                    </th>
                  ))}</tr></thead>
                  <tbody>{sortedProspects.map((recruit) => (
                    <tr key={recruit.prid}>
                      <td data-label="Name" className="playerStatsNameCol">
                        {recruit.name}
                      </td>
                      <td data-label="Position" className="centerCol">{recruit.positionName || "—"}</td>
                      <td data-label="Height" className="centerCol">{recruit.heightLabel || "—"}</td>
                      <td data-label="Weight" className="centerCol">{recruit.weightLabel || "—"}</td>
                      <td data-label="Caliber" className="statCol"><Stars count={recruit.stars} /></td>
                      <td data-label="Hometown">{recruit.city || "—"}</td>
                      <td data-label="State">{recruit.state || "—"}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </>
          )}
    </dialog>
  );
}

function RecruitProfile({ dynastyId, recruit, onClose }) {
  const dialog = useRef(null);
  const [activeTab, setActiveTab] = useState("recruiting");
  const [transferPlayerUid, setTransferPlayerUid] = useState(null);
  const [playerLookupComplete, setPlayerLookupComplete] = useState(!recruit.transfer);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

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

  function dismiss() {
    dialog.current.close();
    onClose();
  }

  function closeOnBackdrop(event) {
    if (event.target !== dialog.current) return;
    const bounds = dialog.current.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) {
      dismiss();
    }
  }

  return (
    <dialog className={`card viewportCenteredModal recruitProfile${recruit.transfer ? " recruitProfileExpanded" : ""}`}
      ref={dialog} aria-labelledby="recruit-profile-name"
      onCancel={(event) => { event.preventDefault(); dismiss(); }} onClick={closeOnBackdrop}>
      <button type="button" className="modalIconClose recruitProfileClose" onClick={dismiss}
        aria-label="Close recruit profile" />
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
    </dialog>
  );
}

export default function Recruiting({ dynastyId, currentYear, offseasonRecruiting }) {
  const [activeView, setActiveView] = useState("prospects");
  const [classYears, setClassYears] = useState([]);
  const [classYear, setClassYear] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [boardFilter, setBoardFilter] = useState("all");
  const [positionFilter, setPositionFilter] = useState("");
  const [starsFilter, setStarsFilter] = useState("");
  const [committedConferenceFilter, setCommittedConferenceFilter] = useState("");
  const [committedTeamFilter, setCommittedTeamFilter] = useState("");
  const [classConferenceFilter, setClassConferenceFilter] = useState("");
  const [classSortKey, setClassSortKey] = useState("rank");
  const [classSortDir, setClassSortDir] = useState("asc");
  const [sortKey, setSortKey] = useState("rank");
  const [sortDir, setSortDir] = useState("asc");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState(null);
  const [selectedClass, setSelectedClass] = useState(null);
  const sourceSeason = recruitingClassToDynastySeason(classYear);
  const offseason = offseasonRecruiting?.[sourceSeason];

  useEffect(() => {
    if (!dynastyId) return;
    let active = true;
    Promise.all([
      db.recruits.where("dynastyId").equals(dynastyId).primaryKeys(),
      db.offseasonRecruits.where("dynastyId").equals(dynastyId).primaryKeys(),
      db.recruitingClassRankings.where("dynastyId").equals(dynastyId).primaryKeys(),
    ]).then(([recruitKeys, offseasonKeys, classKeys]) => {
      if (!active) return;
      const sourceSeasonYears = [
        ...recruitKeys.map(([, year]) => Number(year)),
        ...offseasonKeys.map(([, year]) => Number(year)),
      ];
      const availableClassYears = [...new Set([
        ...sourceSeasonYears.map(dynastySeasonToRecruitingClassYear),
        ...classKeys.map(([, year]) => recruitingRankingStoredYearToClassYear(year, sourceSeasonYears)),
      ].filter(Number.isFinite))].sort((a, b) => b - a);
      setClassYears(availableClassYears);
      const preferredYear = dynastySeasonToRecruitingClassYear(currentYear);
      setClassYear((current) => availableClassYears.includes(Number(current)) ? String(current)
        : availableClassYears.includes(preferredYear) ? String(preferredYear)
          : String(availableClassYears[0] ?? "") || null);
      if (!availableClassYears.length) setData({ inSeasonRows: [], offseasonRows: [], classRankingRows: [] });
    }).catch(() => {
      if (active) setError("Could not load recruiting seasons.");
    });
    return () => { active = false; };
  }, [dynastyId, currentYear, offseasonRecruiting]);

  useEffect(() => {
    if (!dynastyId || !classYear || sourceSeason == null) return;
    let active = true;
    const seasonKey = [dynastyId, Number(sourceSeason)];
    const rankingYears = recruitingRankingLookupYears(classYear);
    Promise.all([
      db.recruits.where("[dynastyId+seasonYear]").equals(seasonKey).toArray(),
      db.offseasonRecruits.where("[dynastyId+seasonYear]").equals(seasonKey).toArray(),
      Promise.all(rankingYears.map((year) => db.recruitingClassRankings
        .where("[dynastyId+seasonYear]").equals([dynastyId, year]).toArray())),
      db.teamSeasons.where("[dynastyId+seasonYear]").equals(seasonKey).toArray(),
      db.teamSeasons.where("dynastyId").equals(dynastyId).toArray(),
      loadTeamLogos(dynastyId),
      db.logoOverrides.where({ dynastyId }).toArray(),
      loadHometownLookup(),
      loadTeamAbbreviationIndex(),
    ]).then(([recruits, offseasonRecruits, rankingSnapshots, teams, allTeamSeasons, teamLogoRows, overrideRows, hometowns, abbreviations]) => {
      if (!active) return;
      const classRankings = rankingSnapshots.find((snapshot) => snapshot.length)
        ?.map((row) => ({ ...row, seasonYear: Number(classYear) })) ?? [];
      const recruitingTeams = offseason?.teams ?? teams;
      const seasonTeamById = new Map(teams.map((team) => [String(team.tgid), team]));
      const logoByTgid = new Map(teamLogoRows.map((row) => [String(row.tgid), row.url]));
      const overrideByTgid = new Map(overrideRows.map((row) => [String(row.tgid), row.url]));
      const teamById = new Map(recruitingTeams.map((team) => {
        const tgid = String(team.tgid);
        const seasonTeam = seasonTeamById.get(tgid);
        return [tgid, {
          tgid,
          name: team.tdna || team.tmna,
          abbreviation: matchTeamAbbreviation(team.tdna, abbreviations) || team.tmab || team.tdna,
          cgid: team.cgid ?? seasonTeam?.cgid ?? null,
          logoUrl: overrideByTgid.get(tgid) || logoByTgid.get(tgid) || "",
        }];
      }));
      const eligibleTeamIds = new Set(teamById.keys());
      const classTeamById = new Map();
      for (const team of [...allTeamSeasons].sort((a, b) => b.seasonYear - a.seasonYear)) {
        const key = String(team.tgid);
        const current = classTeamById.get(key);
        if (!current || (team.seasonYear <= Number(sourceSeason)
          && (current.seasonYear > Number(sourceSeason) || team.seasonYear > current.seasonYear))) {
          classTeamById.set(key, team);
        }
      }
      const board = recruits.some((recruit) => recruit.interestedTeams.length || recruit.committed)
        ? recruits.filter((recruit) => recruit.interestedTeams.length || recruit.committed)
        : recruits;
      const sortRows = (a, b) => (b.overall ?? -1) - (a.overall ?? -1) || a.name.localeCompare(b.name) || a.prid - b.prid;
      const offseasonRows = offseasonRecruits.map((recruit) =>
        decorateRecruit(recruit, recruit.inSeason ? recruitStageLabel(recruit) : "Offseason",
          { offseasonRecord: true, teamById, hometowns, eligibleTeamIds })
      );
      const rankedOffseasonRows = rankOffseasonProspects(offseasonRows);
      const classRankingRows = classRankings.map((row) => {
        const team = teamById.get(String(row.tgid)) || classTeamById.get(String(row.tgid));
        const key = String(row.tgid);
        return {
          ...row,
          school: team?.name || team?.tdna || team?.tmna || `Team ${row.tgid}`,
          logoUrl: team?.logoUrl || overrideByTgid.get(key) || logoByTgid.get(key) || "",
          conferenceId: team?.cgid ?? null,
        };
      }).sort((a, b) => b.recruitingPointsHundredths - a.recruitingPointsHundredths
        || a.school.localeCompare(b.school, undefined, { sensitivity: "base" })
        || Number(a.tgid) - Number(b.tgid));
      let previousPoints;
      let previousRank = 0;
      classRankingRows.forEach((row, index) => {
        if (index === 0 || row.recruitingPointsHundredths !== previousPoints) previousRank = index + 1;
        row.rank = previousRank;
        previousPoints = row.recruitingPointsHundredths;
      });
      const inSeasonRows = board.length
        ? board.map((recruit) => decorateRecruit(recruit, recruitStageLabel(recruit), { teamById, hometowns, eligibleTeamIds })).sort(sortRows)
        : rankedOffseasonRows.filter((recruit) => recruit.inSeason);
      setData({ inSeasonRows, offseasonRows: rankedOffseasonRows, classRankingRows });
    }).catch(() => {
      if (active) setError("Could not load recruits for this season.");
    });
    return () => { active = false; };
  }, [dynastyId, classYear, sourceSeason, offseason]);

  const term = search.trim().toLowerCase();
  const inSeasonRows = data?.inSeasonRows ?? [];
  const offseasonRows = data?.offseasonRows ?? [];
  const classRankingRows = data?.classRankingRows ?? [];
  const rowsByFilter = {
    all: offseason || offseasonRows.length ? offseasonRows : inSeasonRows,
    "in-season": inSeasonRows,
    postseason: offseasonRows.filter((recruit) => !recruit.inSeason && !recruit.transfer),
    transfers: offseasonRows.filter((recruit) => recruit.transfer),
  };
  const seasonRows = offseasonRows.length ? offseasonRows : inSeasonRows;
  const positionOptions = [...new Set(seasonRows.map((recruit) => recruit.positionName).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b));
  const starsOptions = [5, 4, 3, 2, 1].filter((count) => seasonRows.some((recruit) => recruit.stars === count));
  const committedRows = seasonRows.filter((recruit) => recruit.committed && recruit.committedTeamId != null);
  const committedTeamOptions = [...new Map(committedRows.map((recruit) => [String(recruit.committedTeamId), {
    id: String(recruit.committedTeamId),
    name: recruit.committedTeamName || `Team ${recruit.committedTeamId}`,
    conferenceId: recruit.committedConferenceId,
  }])).values()].sort((a, b) => a.name.localeCompare(b.name));
  const committedConferenceOptions = [...new Map(committedTeamOptions
    .filter((team) => team.conferenceId != null)
    .map((team) => [String(team.conferenceId), getConferenceName(team.conferenceId)]))]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const visibleCommittedTeamOptions = committedTeamOptions.filter((team) =>
    !committedConferenceFilter || String(team.conferenceId) === committedConferenceFilter
  );
  const rows = rowsByFilter[boardFilter].map((row, index) => ({ ...row, rank: index + 1 }));
  const recruitingFilteredRows = rows.filter((row) =>
    (!positionFilter || row.positionName === positionFilter)
    && (!starsFilter || String(row.stars) === starsFilter)
    && (!committedConferenceFilter || (row.committed && String(row.committedConferenceId) === committedConferenceFilter))
    && (!committedTeamFilter || (row.committed && String(row.committedTeamId) === committedTeamFilter))
  );
  const direction = sortDir === "desc" ? -1 : 1;
  const sortedRows = [...recruitingFilteredRows].sort((a, b) => {
    const first = recruitSortValue(a, sortKey);
    const second = recruitSortValue(b, sortKey);
    if (first == null && second == null) return 0;
    if (first == null) return 1;
    if (second == null) return -1;
    const primary = typeof first === "number" && typeof second === "number"
      ? first - second
      : String(first).localeCompare(String(second), undefined, { numeric: true, sensitivity: "base" });
    return primary * direction;
  });
  function clickSort(nextKey) {
    if (sortKey === nextKey) {
      setSortDir((current) => current === "asc" ? "desc" : "asc");
    } else {
      setSortKey(nextKey);
      setSortDir(["rank", "name", "position", "tendency", "hometown", "state", "interestedTeams", "stage", "commitment"].includes(nextKey) ? "asc" : "desc");
    }
    setPage(0);
  }
  const filtered = term ? sortedRows.filter((row) =>
    [row.name, row.positionName, row.city, row.state, row.transferFromName].some((value) => value?.toLowerCase().includes(term))
  ) : sortedRows;
  const start = page * PAGE_SIZE;
  const displayed = filtered.slice(start, start + PAGE_SIZE);
  const classConferenceOptions = [...new Set(classRankingRows.map((row) => row.conferenceId).filter((id) => id != null))]
    .sort((a, b) => getConferenceName(a).localeCompare(getConferenceName(b)))
    .map((id) => ({ id: String(id), name: getConferenceName(id) }));
  const visibleClassRows = classRankingRows.filter((row) =>
    !classConferenceFilter || String(row.conferenceId) === classConferenceFilter
  );
  const sortedClassRows = [...visibleClassRows].sort((a, b) => {
    const first = a[classSortKey];
    const second = b[classSortKey];
    const comparison = typeof first === "number" && typeof second === "number"
      ? first - second
      : String(first ?? "").localeCompare(String(second ?? ""), undefined, { numeric: true, sensitivity: "base" });
    return comparison * (classSortDir === "asc" ? 1 : -1);
  });
  function clickClassSort(nextKey) {
    if (classSortKey === nextKey) setClassSortDir((current) => current === "asc" ? "desc" : "asc");
    else {
      setClassSortKey(nextKey);
      setClassSortDir(nextKey === "rank" ? "asc" : "desc");
    }
  }

  return (
    <div className="recruitingPage">
      <h2>Recruiting</h2>
      <div className="playerStatsCategoryRow recruitingViewTabs" role="tablist" aria-label="Recruiting views">
        <button type="button" role="tab" aria-selected={activeView === "prospects"}
          className={`toggleBtn playerStatsCategoryBtn${activeView === "prospects" ? " active" : ""}`}
          onClick={() => setActiveView("prospects")}>Prospects</button>
        <button type="button" role="tab" aria-selected={activeView === "classRankings"}
          className={`toggleBtn playerStatsCategoryBtn${activeView === "classRankings" ? " active" : ""}`}
          onClick={() => setActiveView("classRankings")}>Class Rankings</button>
      </div>
      {classYears.length > 0 && (
        <div className="playerStatsFilters flexRowWrap">
          <select aria-label="Recruiting class year" value={classYear ?? ""} onChange={(event) => {
            const year = event.target.value;
            setData(null);
            setError("");
            setClassYear(year);
            setBoardFilter("all");
            setPositionFilter("");
            setStarsFilter("");
            setCommittedConferenceFilter("");
            setCommittedTeamFilter("");
            setPage(0);
          }}>
            {classYears.map((year) => <option key={year} value={year}>{year} Class</option>)}
          </select>
          {activeView === "prospects" && <>
          <select aria-label="Recruiting board" value={boardFilter} onChange={(event) => {
            setBoardFilter(event.target.value);
            setPage(0);
          }}>
            <option value="all">All Prospects</option>
            <option value="in-season">In Season</option>
            <option value="postseason">Offseason</option>
            <option value="transfers">Transfers</option>
          </select>
          <select aria-label="Position" value={positionFilter} onChange={(event) => {
            setPositionFilter(event.target.value);
            setPage(0);
          }}>
            <option value="">All Positions</option>
            {positionOptions.map((position) => <option key={position} value={position}>{position}</option>)}
          </select>
          <select aria-label="Stars" value={starsFilter} onChange={(event) => {
            setStarsFilter(event.target.value);
            setPage(0);
          }}>
            <option value="">All Star Ratings</option>
            {starsOptions.map((count) => <option key={count} value={count}>{count} Star{count === 1 ? "" : "s"}</option>)}
          </select>
          <select aria-label="Committed conference" value={committedConferenceFilter} onChange={(event) => {
            setCommittedConferenceFilter(event.target.value);
            setCommittedTeamFilter("");
            setPage(0);
          }}>
            <option value="">All Committed Conferences</option>
            {committedConferenceOptions.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
          <select aria-label="Committed team" value={committedTeamFilter} onChange={(event) => {
            setCommittedTeamFilter(event.target.value);
            setPage(0);
          }}>
            <option value="">All Committed Teams</option>
            {visibleCommittedTeamOptions.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
          <input type="search" aria-label="Find recruits" placeholder="Find recruits" value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(0); }} />
          </>}
          {activeView === "classRankings" && <select aria-label="Conference" value={classConferenceFilter}
            onChange={(event) => setClassConferenceFilter(event.target.value)}>
            <option value="">All Conferences</option>
            {classConferenceOptions.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>}
        </div>
      )}
      {activeView === "classRankings" ? (
        error ? <p role="alert">{error}</p> : !data ? <p className="muted" role="status">Loading class rankings…</p>
          : !classRankingRows.length ? <p className="muted">Final rankings for the {classYear} Class are not available yet. Your selected class year has been kept.</p>
            : !sortedClassRows.length ? <p className="muted">No recruiting classes match this conference.</p> : (
              <div className="tableWrap statsTableWrap">
                <table className="table statsTable playerStatsTable teamRostersTable">
                  <colgroup>
                    <col className="playerStatsRankCol" />
                    <col className="playerStatsNameColWidth" />
                    {CLASS_RANKING_COLUMNS.slice(2).map(([key]) => <col key={key} className="playerStatsStatCol" />)}
                  </colgroup>
                  <thead><tr>{CLASS_RANKING_COLUMNS.map(([key, label]) => (
                    <th key={key} scope="col"
                      className={key === "rank" ? "centerCol" : key === "school" ? "playerStatsNameCol" : "statCol"}
                      aria-sort={classSortKey === key ? (classSortDir === "asc" ? "ascending" : "descending") : "none"}
                      onClick={() => clickClassSort(key)}
                      style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                      title={`Sort by ${label}`}>
                      {label.toUpperCase()}{classSortKey === key ? (classSortDir === "asc" ? " ↑" : " ↓") : ""}
                    </th>
                  ))}</tr></thead>
                  <tbody>{sortedClassRows.map((row) => (
                    <tr key={row.tgid}>
                      <td data-label="Rank" className="centerCol">{row.rank}</td>
                      <td data-label="School" className="playerStatsNameCol">
                        <span className="rosterNameCell">
                          {row.logoUrl && <img className="teamLogo" src={row.logoUrl} alt="" aria-hidden="true"
                            onError={(event) => { event.currentTarget.style.display = "none"; }} />}
                          <button type="button" className="tableLink recruitClassLink" onClick={() => {
                            setSelected(null);
                            setSelectedClass(row);
                          }}>{row.school}</button>
                        </span>
                      </td>
                      <td data-label="Commits" className="statCol">{row.totalCommitments}</td>
                      <td data-label="5 Star" className="statCol">{row.fiveStarCommitments}</td>
                      <td data-label="4 Star" className="statCol">{row.fourStarCommitments}</td>
                      <td data-label="3 Star" className="statCol">{row.threeStarCommitments}</td>
                      <td data-label="2 Star" className="statCol">{row.twoStarCommitments}</td>
                      <td data-label="1 Star" className="statCol">{row.oneStarCommitments}</td>
                      <td data-label="Average" className="statCol">{(row.classAverageHundredths / 100).toFixed(2)}</td>
                      <td data-label="Points" className="statCol">
                        {row.overflowCorrected ? (
                          <span className="recruitingClassCorrectedScore"
                            title={`Corrected by +327.68 from stored score ${(row.originalRecruitingPointsHundredths / 100).toFixed(2)} after detecting a 15-bit RVRP overflow.`}
                            aria-label={`${(row.recruitingPointsHundredths / 100).toFixed(2)} points; corrected from ${(row.originalRecruitingPointsHundredths / 100).toFixed(2)} for a detected storage overflow`}>
                            {(row.recruitingPointsHundredths / 100).toFixed(2)}
                          </span>
                        ) : (row.recruitingPointsHundredths / 100).toFixed(2)}
                      </td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )
      ) : error ? <p role="alert">{error}</p> : !dynastyId || (data && !inSeasonRows.length && !offseasonRows.length) ? (
        <p className="muted">{classYear ? `No recruiting data imported for the ${classYear} Class.` : "No recruiting data imported yet."} Use Refresh Dynasty to load your save.</p>
      ) : data && !offseason && !offseasonRows.length && (boardFilter === "postseason" || boardFilter === "transfers") ? (
        <p className="muted">Refresh Dynasty during offseason recruiting to load this board.</p>
      ) : !data ? <p className="muted" role="status">Loading recruits…</p> : !filtered.length ? (
        <p className="muted">{term ? "No recruits match your search." : "No recruits on this board."}</p>
      ) : (
        <>
          <div className="tableWrap statsTableWrap">
            <table className="table statsTable playerStatsTable teamRostersTable recruitingTable">
              <thead><tr>
                {RECRUIT_SORT_COLUMNS.map(([key, label]) => (
                  <th key={key} scope="col" className={label === "Name" ? "playerStatsNameCol" : undefined}
                    aria-sort={sortKey === key ? (sortDir === "asc" ? "ascending" : "descending") : "none"}>
                    <button type="button" className="recruitSortButton" onClick={() => clickSort(key)}
                      aria-label={`Sort by ${label}${sortKey === key ? `, ${sortDir === "asc" ? "ascending" : "descending"}` : ""}`}>
                      {label.toUpperCase()}{sortKey === key ? (sortDir === "asc" ? " ↑" : " ↓") : ""}
                    </button>
                  </th>
                ))}
              </tr></thead>
              <tbody>
                {displayed.map((recruit) => (
                  <tr key={recruit.prid}>
                    <td data-label="Rank">{recruit.rank}</td>
                    <td data-label="Name" className="playerStatsNameCol">
                      <button type="button" className="tableLink recruitName" onClick={() => setSelected(recruit)}>
                        {recruit.name}
                      </button>
                    </td>
                    <td data-label="Pos">{recruit.positionName || "—"}</td>
                    <td data-label="Height">{recruit.heightLabel || "—"}</td>
                    <td data-label="Weight">{recruit.weightLabel || "—"}</td>
                    <td data-label="Caliber"><Stars count={recruit.stars} /></td>
                    <td data-label="Tendency">{recruit.tendency || "—"}</td>
                    <td data-label="Hometown">{recruit.city || "—"}</td>
                    <td data-label="State">{recruit.state || "—"}</td>
                    <td data-label="Interested Teams">
                      {recruit.committed || !recruit.schools.length ? "—" : (
                        <span className="recruitInterestedTeamLogos">
                          {recruit.schools.slice(0, 3).map((team) => (
                            <InterestedTeamLogo key={team.tgid} team={team} />
                          ))}
                        </span>
                      )}
                    </td>
                    <td data-label="Stage">{recruit.stageName}</td>
                    <td data-label="Commitment">
                      {recruit.committed ? (
                        <span className="recruitCommitmentTeam">
                          {recruit.committedTeamLogoUrl && (
                            <img className="teamLogo recruitCommittedTeamTableLogo" src={recruit.committedTeamLogoUrl}
                              alt="" aria-hidden="true" onError={(event) => { event.currentTarget.style.display = "none"; }} />
                          )}
                          <span>{recruit.committedTeamName || "—"}</span>
                        </span>
                      ) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="recruitPagination">
            <span className="kicker" role="status">{start + 1}–{start + displayed.length} of {filtered.length} recruits</span>
            <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
            <button type="button" disabled={start + PAGE_SIZE >= filtered.length} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </>
      )}
      {selectedClass ? (
        <RecruitClassProfile dynastyId={dynastyId} classRecord={selectedClass} offseasonRecruiting={offseasonRecruiting}
          onClose={() => setSelectedClass(null)} />
      ) : selected && <RecruitProfile dynastyId={dynastyId} recruit={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
