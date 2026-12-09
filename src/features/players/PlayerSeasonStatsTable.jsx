import { Link } from "react-router-dom";
import { ONE_DECIMAL_KEYS, classLabel, derivedValue, formatStat } from "../../domain/players/playerStatsUtils";
import { valueForStat } from "./playerProfileStats";

export default function PlayerSeasonStatsTable({
  embeddedProfile, activeDefs, seasonRowsForTab, teamBySeasonTgid, overrideByTgid,
  logoByTgid, tab, leadersBySeason, hasMultipleStatTeams, teamTotalsForTab,
  careerGp, careerTotals, careerAwaitingFirstGame,
}) {
  const isDefenseTab = tab === "Defense";
  const isKickingTab = tab === "Kicking";
  const seasonNoteGroups = isDefenseTab ? [3, 4, 3, 3] : isKickingTab ? [4, 3] : null;
  const defenseDividerClass = (idx) => {
    if (!isDefenseTab) return "";
    if (idx === 0 || idx === 3 || idx === 7 || idx === 10) return " tableGroupDivider";
    return "";
  };
  const kickingDividerClass = (idx) => {
    if (!isKickingTab) return "";
    if (idx === 0 || idx === 4) return " tableGroupDivider";
    return "";
  };
  function playerSeasonPriorityClass(key) {
    return "";
  }

  return (
    <div className="tableWrap statsTableWrap" style={{ width: "100%", maxWidth: embeddedProfile ? "100%" : 1000, marginLeft: "auto", marginRight: "auto" }}>
      <table className="table statsTable playerSeasonTable">
        <thead>
          {isDefenseTab ? (
            <>
               <tr className="statsGroupRow">
                <th colSpan={4}></th>
                <th colSpan={3} className="tableGroupHeader tableGroupDivider">TACKLES</th>
                <th colSpan={4} className="tableGroupHeader tableGroupDivider">INTERCEPTIONS</th>
                <th colSpan={3} className="tableGroupHeader tableGroupDivider">FUMBLES</th>
                <th colSpan={3} className="tableGroupHeader tableGroupDivider">SCORING</th>
              </tr>
               <tr className="statsGroupRow">
                <th>Season</th>
                <th>Team</th>
                <th>Class</th>
                <th className="centerCol">G</th>
                {activeDefs.map((c, idx) => {
                  const isTackleStart = idx === 0;
                  const isIntStart = idx === 3;
                  const isFumbleStart = idx === 7;
                  const isScoreStart = idx === 10;
                  return (
                    <th
                      key={c.key}
                      title={c.fullLabel}
                      className={`${
                        isTackleStart || isIntStart || isFumbleStart || isScoreStart
                          ? "tableGroupDivider "
                          : ""
                      }statCol ${playerSeasonPriorityClass(c.key)}`}
                    >
                      {c.label}
                    </th>
                  );
                })}
              </tr>
            </>
          ) : isKickingTab ? (
            <>
              <tr>
                <th colSpan={4}></th>
                <th colSpan={4} className="tableGroupHeader tableGroupDivider">FIELD GOALS</th>
                <th colSpan={3} className="tableGroupHeader tableGroupDivider">EXTRA POINTS</th>
              </tr>
              <tr>
                <th>Season</th>
                <th>Team</th>
                <th>Class</th>
                <th className="centerCol">G</th>
                {activeDefs.map((c, idx) => {
                  const isFgStart = idx === 0;
                  const isXpStart = idx === 4;
                  return (
                    <th
                      key={c.key}
                      title={c.fullLabel}
                      className={`${isFgStart || isXpStart ? "tableGroupDivider " : ""}statCol ${playerSeasonPriorityClass(c.key)}`}
                    >
                      {c.label}
                    </th>
                  );
                })}
              </tr>
            </>
          ) : (
            <tr>
              <th>Season</th>
              <th>Team</th>
              <th>Class</th>
              <th className="centerCol">G</th>
              {activeDefs.map((c) => (
                <th key={c.key} title={c.fullLabel} className={`statCol ${playerSeasonPriorityClass(c.key)}`}>
                  {c.label}
                </th>
              ))}
            </tr>
          )}
        </thead>
        <tbody>
          {seasonRowsForTab.map(({ row, hasStats, seasonGp, showSeasonNote }) => {
            const redshirtYear = Number(row.redshirt) === 1;
            const yearLabel = row.classYear != null ? classLabel(row.classYear) : "";
            const yearText = yearLabel
              ? `${yearLabel}${Number(row.redshirt) >= 2 ? " (RS)" : ""}`
              : "";
            const tgid = row.tgid != null ? String(row.tgid) : "";
            const teamRow = tgid ? teamBySeasonTgid.get(`${row.seasonYear}|${tgid}`) || null : null;
            const teamLabel = teamRow
              ? `${String(teamRow.tdna ?? "").trim()} ${String(teamRow.tmna ?? "").trim()}`.trim()
              : tgid
                ? `TGID ${tgid}`
                : "Unknown";
            const logoUrl = overrideByTgid.get(tgid) || logoByTgid.get(tgid) || null;
            return (
              <tr key={row.seasonYear}>
                <td>{row.seasonYear}</td>
                <td>
                  {tgid ? (
                    <Link
                      to={`/team/${tgid}?season=${row.seasonYear}`}
                      style={{ color: "inherit", textDecoration: "none" }}
                    >
                      <div className="teamCell">
                        {logoUrl ? (
                          <img
                            className="teamLogo"
                            src={logoUrl}
                            alt=""
                            loading="lazy"
                            referrerPolicy="no-referrer"
                          />
                        ) : null}
                        <span>{teamLabel}</span>
                      </div>
                    </Link>
                  ) : (
                    <div className="teamCell tableNonInteractiveText">
                      {logoUrl ? (
                        <img
                          className="teamLogo"
                          src={logoUrl}
                          alt=""
                          loading="lazy"
                          referrerPolicy="no-referrer"
                        />
                      ) : null}
                      <span>{teamLabel}</span>
                    </div>
                  )}
                </td>
                <td>{yearText}</td>
                {showSeasonNote ? (
                  <>
                    {seasonNoteGroups && <td className="centerCol"></td>}
                    {(seasonNoteGroups ?? [activeDefs.length + 1]).map((span, index) => (
                      <td
                        key={index}
                        className={seasonNoteGroups ? "playerSeasonNoteCell tableGroupDivider" : "playerSeasonNoteCell"}
                        colSpan={span}
                      >
                        <div className="playerSeasonNote">
                          <span>{redshirtYear ? "Redshirt Year" : "Did Not Play"}</span>
                        </div>
                      </td>
                    ))}
                  </>
                ) : (
                  <>
                    <td className="centerCol">{seasonGp > 0 ? seasonGp : "-"}</td>
                    {activeDefs.map((c, idx) => {
                      const value = hasStats ? valueForStat(row, c.key, tab) : 0;
                      const leaderValue = leadersBySeason.get(String(row.seasonYear))?.get(c.key);
                      const isLeader = Number.isFinite(leaderValue) && leaderValue > 0 && value === leaderValue;
                      return (
                        <td
                          key={c.key}
                          className={`statCol ${playerSeasonPriorityClass(c.key)}${isLeader ? " playerStatLeader" : ""}${defenseDividerClass(idx)}${kickingDividerClass(idx)}`}
                        >
                          {hasStats ? formatStat(value, c.key) : 0}
                        </td>
                      );
                    })}
                  </>
                )}
              </tr>
            );
          })}
          {hasMultipleStatTeams && teamTotalsForTab.length ? (
            <tr className="playerTotalsDivider">
              <td colSpan={activeDefs.length + 4}></td>
            </tr>
          ) : null}
          {hasMultipleStatTeams ? teamTotalsForTab.map((team) => {
            const teamRow =
              teamBySeasonTgid.get(`${team.lastSeason}|${team.tgid}`) ||
              teamBySeasonTgid.get(`${team.firstSeason}|${team.tgid}`) ||
              null;
            const teamLabel = teamRow
              ? `${String(teamRow.tdna ?? "").trim()} ${String(teamRow.tmna ?? "").trim()}`.trim()
              : `TGID ${team.tgid}`;
            const logoUrl = overrideByTgid.get(team.tgid) || logoByTgid.get(team.tgid) || null;
            const teamGp = team.gpTotal;
            return (
              <tr key={`team-${team.tgid}`}>
                <td>Team Total</td>
                <td>
                  <Link
                    to={`/team/${team.tgid}?season=${team.lastSeason || team.firstSeason}`}
                    style={{ color: "inherit", textDecoration: "none" }}
                  >
                    <div className="teamCell">
                      {logoUrl ? (
                        <img
                          className="teamLogo"
                          src={logoUrl}
                          alt=""
                          loading="lazy"
                          referrerPolicy="no-referrer"
                        />
                      ) : null}
                      <span>{teamLabel}</span>
                    </div>
                  </Link>
                </td>
                <td></td>
                <td className="centerCol">{teamGp > 0 ? teamGp : "-"}</td>
                {activeDefs.map((c, idx) => {
                  const value = ONE_DECIMAL_KEYS.has(c.key)
                    ? derivedValue(team.totals, c.key, teamGp)
                    : team.totals[c.key];
                  return (
                    <td
                      key={c.key}
                      className={`statCol ${playerSeasonPriorityClass(c.key)}${defenseDividerClass(idx)}${kickingDividerClass(idx)}`}
                    >
                      {formatStat(value, c.key)}
                    </td>
                  );
                })}
              </tr>
            );
          }) : null}
          <tr>
            <td>Career</td>
            <td></td>
            <td></td>
            <td className="centerCol">{careerGp > 0 ? careerGp : "-"}</td>
            {activeDefs.map((c, idx) => {
              const value = ONE_DECIMAL_KEYS.has(c.key)
                ? derivedValue(careerTotals, c.key, careerGp)
                : careerTotals[c.key];
              return (
                <td
                  key={c.key}
                  className={`statCol ${playerSeasonPriorityClass(c.key)}${defenseDividerClass(idx)}${kickingDividerClass(idx)}`}
                >
                  {careerAwaitingFirstGame && value == null ? 0 : formatStat(value, c.key)}
                </td>
              );
            })}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
