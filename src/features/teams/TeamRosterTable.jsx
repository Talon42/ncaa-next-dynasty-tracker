import { useState } from "react";
import ProfileLink from "../../components/football/ProfileLink";
import { classLabel, positionLabel } from "../../domain/players/playerStatsUtils";

const RATING_COLS = [
  { key: "povr", label: "OVR", divider: true },
  { key: "pspd", label: "SPD" },
  { key: "pstr", label: "STR" },
  { key: "pawr", label: "AWR" },
  { key: "pagi", label: "AGI" },
  { key: "pacc", label: "ACC" },
  { key: "pcth", label: "CTH" },
  { key: "pcar", label: "CAR" },
  { key: "pjmp", label: "JMP" },
  { key: "pbtk", label: "BTK" },
  { key: "ptak", label: "TAK" },
  { key: "pthp", label: "THP" },
  { key: "ptha", label: "THA" },
  { key: "ppbk", label: "PBK" },
  { key: "prbk", label: "RBK" },
  { key: "pkpr", label: "KPW" },
  { key: "pkac", label: "KAC" },
  { key: "psta", label: "STA" },
];

export default function TeamRosterTable({
  showPosColumn, clickSort, sortKey, sortIndicator, displayedRows, rankLabels,
  showTeamLogo, showTeamAbbr, visibleCount, filteredRows, setVisibleCount,
}) {
  const [full, setFull] = useState(false);
  // The default view shows common ratings and keeps the active sort in view.
  const ratings = full ? RATING_COLS : RATING_COLS.filter((col, index) => index < 6 || col.key === sortKey);
  return (
    <div>
      <div className="tableScanControls">
        <button type="button" className="toggleBtn" aria-pressed={full} onClick={() => setFull((value) => !value)}>All ratings</button>
      </div>
      <div className="tableWrap statsTableWrap tableScanWrap" data-expanded={full ? "" : undefined} tabIndex={0}>
        <table className="table statsTable playerStatsTable teamRostersTable tableScan" data-expanded={full ? "" : undefined}>
          <colgroup>
            <col className="tableScanRank" />
            <col className="tableScanIdentity" />
            {showPosColumn ? <col className="playerStatsMetaCol" /> : null}
            <col className="playerStatsMetaCol" />
            {ratings.map((c) => (
              <col key={c.key} className="playerStatsStatCol" />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th style={{ whiteSpace: "nowrap" }}>RNK</th>
              <th
                onClick={() => clickSort("playerName")}
                style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                title="Sort"
                className="playerStatsNameCol"
              >
                <span className="playerIdentityHeaderContent">
                  <span>NAME{sortIndicator("playerName")}</span>
                  <button
                    type="button"
                    className="playerIdentitySortButton"
                    onClick={(event) => {
                      event.stopPropagation();
                      clickSort("jerseyNumber");
                    }}
                    title="Sort by jersey number"
                    aria-label="Sort by jersey number"
                  >
                    #{sortIndicator("jerseyNumber")}
                  </button>
                </span>
              </th>
              {showPosColumn ? (
                <th
                  onClick={() => clickSort("position")}
                  style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                  title="Sort"
                  className="centerCol"
                >
                  POS{sortIndicator("position")}
                </th>
              ) : null}
              <th
                onClick={() => clickSort("classYear")}
                style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                title="Sort"
                className="centerCol dividerAfter"
              >
                YR{sortIndicator("classYear")}
              </th>

              {ratings.map((c) => (
                <th
                  key={c.key}
                  onClick={() => clickSort(c.key)}
                  style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                  title="Sort"
                  className={`${c.divider ? "tableGroupDivider " : ""}statCol`}
                >
                  {c.label}
                  {sortIndicator(c.key)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {displayedRows.map((r, idx) => (
              <tr key={`${r.playerUid || r.pgid || idx}`}>
                <td data-label="RNK" className="rankCol">
                  {rankLabels[idx] || ""}
                </td>
                <td data-label="NAME" className="playerStatsNameCol">
                  <div className="playerIdentityCell">
                  {showTeamLogo && r.logoUrl ? (
                    <ProfileLink
                      to={`/team/${r.tgid}`}
                      className="playerIdentityLogoLink"
                      title={r.teamName}
                      aria-label={`View ${r.teamName}`}
                    >
                      <img
                        className="playerIdentityLogo"
                        src={r.logoUrl}
                        alt=""
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                      />
                    </ProfileLink>
                  ) : null}
                  <span className="playerIdentityText">
                    {r.playerUid ? (
                      <ProfileLink to={`/player/${r.playerUid}`} className="playerIdentityPrimary">
                        {r.playerName}
                      </ProfileLink>
                    ) : (
                      <span className="playerIdentityPrimary tableNonInteractiveText">{r.playerName}</span>
                    )}
                    {(r.jerseyNumber != null || (showTeamAbbr && r.teamSchoolName)) ? (
                      <span className="playerIdentitySecondary">
                        {[
                          r.jerseyNumber != null ? `#${r.jerseyNumber}` : "",
                          showTeamAbbr ? r.teamSchoolName : "",
                        ].filter(Boolean).join(" • ")}
                      </span>
                    ) : null}
                  </span>
                  </div>
                </td>
                {showPosColumn ? (
                  <td data-label="POS" className="centerCol">
                    {positionLabel(r.position)}
                  </td>
                ) : null}
                <td data-label="YR" className="centerCol dividerAfter">
                  {classLabel(r.classYear)}
                </td>

                {ratings.map((c) => {
                  const v = Number(r?.[c.key]);
                  return (
                    <td
                      key={c.key}
                      data-label={c.label}
                      className={`${c.divider ? "tableGroupDivider " : ""}statCol`}
                    >
                      {Number.isFinite(v) ? v : ""}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {visibleCount < filteredRows.length ? (
        <div style={{ marginTop: 12 }}>
          <button className="toggleBtn" onClick={() => setVisibleCount((cur) => cur + 100)}>
            Load 100 more
          </button>
        </div>
      ) : null}
    </div>
  );
}
