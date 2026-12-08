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
  showPosColumn, clickSort, sortIndicator, displayedRows, rankLabels,
  showTeamLogo, showTeamAbbr, visibleCount, filteredRows, setVisibleCount,
}) {
  return (
    <div style={{ width: "100%", maxWidth: "100%", minWidth: 0 }}>
      <div className="tableWrap statsTableWrap" style={{ width: "100%", maxWidth: "100%" }}>
        <table className="table statsTable playerStatsTable teamRostersTable">
          <colgroup>
            <col className="playerStatsRankCol" />
            <col className="playerStatsNameColWidth" />
            {showPosColumn ? <col className="playerStatsMetaCol" /> : null}
            <col className="playerStatsMetaCol" />
            {RATING_COLS.map((c) => (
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

              {RATING_COLS.map((c) => (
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
                    <Link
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
                    </Link>
                  ) : null}
                  <span className="playerIdentityText">
                    {r.playerUid ? (
                      <ProfileLink to={`/player/${r.playerUid}`} className="playerIdentityPrimary">
                        {r.playerName}
                      </ProfileLink>
                    ) : (
                      <span className="playerIdentityPrimary">{r.playerName}</span>
                    )}
                    {(r.jerseyNumber != null || (
                      showTeamAbbr && r.teamName && r.teamName !== "Unknown" &&
                      r.teamName !== r.tgid && !r.teamName.startsWith("TGID ")
                    )) ? (
                      <span className="playerIdentitySecondary">
                        {[
                          r.jerseyNumber != null ? `#${r.jerseyNumber}` : "",
                          showTeamAbbr && r.teamName !== "Unknown" && r.teamName !== r.tgid && !r.teamName.startsWith("TGID ")
                            ? r.teamName
                            : "",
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

                {RATING_COLS.map((c) => {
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
