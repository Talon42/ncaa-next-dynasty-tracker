import { Link } from "react-router-dom";
import ProfileLink from "../../components/football/ProfileLink";
import { classLabel, formatStat, getGpForTab, positionLabel } from "../../domain/players/playerStatsUtils";
import { normalizeTab, valueForStat } from "./playerStatValues";

export default function PlayerStatsTable({
  isReturnsTab, isDefenseTab, isScoringTab, isOffenseTab, colsForTab,
  clickSort, sortIndicator, isKickingTab, isPuntingTab, displayedRows,
  rankLabels, seasonYear, tab, visibleCount, tabRows,
  setVisibleCount,
}) {
  return (
    <div style={{ width: "100%", maxWidth: "100%", minWidth: 0 }}>
      <div className="tableWrap statsTableWrap" style={{ width: "100%", maxWidth: "100%" }}>
        <table
          className={[
            "table",
            "statsTable",
            "playerStatsTable",
            isReturnsTab ? "returnsStatsTable" : "",
            isDefenseTab ? "defenseStatsTable" : "",
            isScoringTab ? "scoringStatsTable" : "",
            isOffenseTab ? "offenseStatsTable" : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <colgroup>
            <col className="playerStatsRankCol" />
            <col className="playerStatsJerseyCol" />
            <col className="playerStatsNameColWidth" />
            <col className="playerStatsMetaCol" />
            <col className="playerStatsMetaCol" />
            <col className="playerStatsStatCol playerStatsGColWidth" />
            {colsForTab.map((c) => (
              <col key={c.key} className="playerStatsStatCol" />
            ))}
          </colgroup>
          <thead>
            {isReturnsTab ? (
              <>
                <tr className="statsGroupRow">
                  <th colSpan={3} className="tableGroupDivider"></th>
                  <th colSpan={3}></th>
                  <th colSpan={5} className="tableGroupHeader tableGroupDivider">KICKOFFS</th>
                  <th colSpan={5} className="tableGroupHeader tableGroupDivider">PUNTS</th>
                </tr>
                <tr className="returnsGroupRowCompact">
                  <th colSpan={5}></th>
                  <th colSpan={3} className="tableGroupHeader tableGroupDivider">KICKOFFS</th>
                  <th colSpan={3} className="tableGroupHeader tableGroupDivider">PUNTS</th>
                </tr>
                <tr className="returnsGroupRowTiny">
                  <th colSpan={5}></th>
                  <th colSpan={3} className="tableGroupHeader tableGroupDivider">KICKOFFS</th>
                  <th colSpan={3} className="tableGroupHeader tableGroupDivider">PUNTS</th>
                </tr>
                <tr className="statsGroupRow">
                  <th style={{ whiteSpace: "nowrap", textAlign: "center" }}>RNK</th>
                  <th style={{ whiteSpace: "nowrap", textAlign: "left" }}>#</th>
                  <th
                    onClick={() => clickSort("playerName")}
                    style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                    title="Sort"
                    className="playerStatsNameCol"
                  >
                    NAME{sortIndicator("playerName")}
                  </th>
                  <th
                    onClick={() => clickSort("position")}
                    style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                    title="Sort"
                    className={`centerCol${isScoringTab ? "" : " tableGroupDivider"}`}
                  >
                    POS{sortIndicator("position")}
                  </th>
                  <th
                    onClick={() => clickSort("classYear")}
                    style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                    title="Sort"
                    className="centerCol"
                  >
                    YR{sortIndicator("classYear")}
                  </th>
                    <th
                      onClick={() => clickSort("gp")}
                      style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                      title="Sort"
                      className={`centerCol${isOffenseTab || isDefenseTab ? " gDividerLeft" : ""}`}
                    >
                    G{sortIndicator("gp")}
                    </th>

                  {colsForTab.map((c, idx) => {
                    const isKickoffStart = idx === 0;
                    const isPuntStart = idx === 5;
                    return (
                      <th
                        key={c.key}
                        onClick={() => clickSort(c.key)}
                        style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                        title={c.fullLabel}
                        className={`${isKickoffStart || isPuntStart ? "tableGroupDivider " : ""}statCol`}
                      >
                        {c.key === "defTkl" ? (
                          <>
                            {c.label}
                          </>
                        ) : (
                          c.label
                        )}
                        {sortIndicator(c.key)}
                      </th>
                    );
                  })}
                </tr>
              </>
            ) : isKickingTab ? (
              <>
                <tr className="statsGroupRow">
                  <th colSpan={6}></th>
                  <th colSpan={4} className="tableGroupHeader tableGroupDivider">FIELD GOALS</th>
                  <th colSpan={3} className="tableGroupHeader tableGroupDivider">EXTRA POINTS</th>
                </tr>
                <tr className="kickingGroupRowCompact">
                  <th colSpan={5}></th>
                  <th colSpan={4} className="tableGroupHeader tableGroupDivider">FIELD GOALS</th>
                  <th colSpan={3} className="tableGroupHeader tableGroupDivider">EXTRA POINTS</th>
                </tr>
                <tr className="statsGroupRow">
                  <th style={{ whiteSpace: "nowrap", textAlign: "center" }}>RNK</th>
                  <th style={{ whiteSpace: "nowrap", textAlign: "left" }}>#</th>
                  <th
                    onClick={() => clickSort("playerName")}
                    style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                    title="Sort"
                    className="playerStatsNameCol"
                  >
                    NAME{sortIndicator("playerName")}
                  </th>
                  <th
                    onClick={() => clickSort("position")}
                    style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                    title="Sort"
                    className="centerCol"
                  >
                    POS{sortIndicator("position")}
                  </th>
                  <th
                    onClick={() => clickSort("classYear")}
                    style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                    title="Sort"
                    className="centerCol"
                  >
                    YR{sortIndicator("classYear")}
                  </th>
                  <th
                    onClick={() => clickSort("gp")}
                    style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                    title="Sort"
                    className={`centerCol${
                      isOffenseTab || isDefenseTab || isScoringTab || isPuntingTab ? " gDividerLeft" : ""
                    }`}
                  >
                    G{sortIndicator("gp")}
                  </th>

                  {colsForTab.map((c, idx) => {
                    const isFgStart = idx === 0;
                    const isXpStart = idx === 4;
                    return (
                      <th
                        key={c.key}
                        onClick={() => clickSort(c.key)}
                        style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                        title={c.fullLabel}
                        className={`${isFgStart || isXpStart ? "tableGroupDivider " : ""}statCol`}
                      >
                        {c.label}
                        {sortIndicator(c.key)}
                      </th>
                    );
                  })}
                </tr>
              </>
            ) : isDefenseTab ? (
              <>
                <tr className="statsGroupRow">
                  <th colSpan={5}></th>
                  <th colSpan={4} className="tableGroupHeader tableGroupDivider">TACKLES</th>
                  <th colSpan={4} className="tableGroupHeader tableGroupDivider">INTERCEPTIONS</th>
                  <th colSpan={3} className="tableGroupHeader tableGroupDivider">FUMBLES</th>
                  <th colSpan={3} className="tableGroupHeader tableGroupDivider">SCORING</th>
                </tr>
                <tr>
                  <th style={{ whiteSpace: "nowrap", textAlign: "center" }}>RNK</th>
                  <th style={{ whiteSpace: "nowrap", textAlign: "left" }}>#</th>
                  <th
                    onClick={() => clickSort("playerName")}
                    style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                    title="Sort"
                    className="playerStatsNameCol"
                  >
                    NAME{sortIndicator("playerName")}
                  </th>
                  <th
                    onClick={() => clickSort("position")}
                    style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                    title="Sort"
                    className="centerCol"
                  >
                    POS{sortIndicator("position")}
                  </th>
                  <th
                    onClick={() => clickSort("classYear")}
                    style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                    title="Sort"
                    className="centerCol"
                  >
                    YR{sortIndicator("classYear")}
                  </th>
                  <th
                    onClick={() => clickSort("gp")}
                    style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                    title="Sort"
                    className={`centerCol${isOffenseTab || isDefenseTab ? " gDividerLeft" : ""} dividerAfter`}
                  >
                    G{sortIndicator("gp")}
                  </th>

                  {colsForTab.map((c, idx) => {
                    const isTackleStart = idx === 0;
                    const isIntStart = idx === 3;
                    const isFumbleStart = idx === 7;
                    const isScoreStart = idx === 10;
                    return (
                      <th
                        key={c.key}
                        onClick={() => clickSort(c.key)}
                        style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                        title={c.fullLabel}
                        className={`${
                          (isIntStart || isFumbleStart || isScoreStart) ||
                          (isTackleStart && !isDefenseTab)
                            ? "tableGroupDivider "
                            : ""
                        }${isDefenseTab && isTackleStart ? "noDividerAfterG " : ""}${c.key === "defPDef" || c.key === "defInt" || c.key === "defFF" ? "noDividerBelow1024 " : ""}statCol`}
                      >
                        {c.key === "defTkl" ? (
                          <>
                            {c.label}
                          </>
                        ) : (
                          c.label
                        )}
                        {sortIndicator(c.key)}
                      </th>
                    );
                  })}
                </tr>
              </>
            ) : isScoringTab ? (
              <>
                <tr className="scoringGroupFull">
                  <th colSpan={3}></th>
                  <th colSpan={3}></th>
                  <th colSpan={4} className="tableGroupHeader tableGroupDivider">TOUCHDOWNS</th>
                    <th colSpan={4} className="tableGroupHeader tableGroupDivider">SCORING</th>
                  </tr>
                <tr>
                  <th style={{ whiteSpace: "nowrap", textAlign: "center" }}>RNK</th>
                  <th style={{ whiteSpace: "nowrap", textAlign: "left" }}>#</th>
                <th
                  onClick={() => clickSort("playerName")}
                  style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                  title="Sort"
                  className="playerStatsNameCol"
                >
                    NAME{sortIndicator("playerName")}
                  </th>
                  <th
                    onClick={() => clickSort("position")}
                    style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                    title="Sort"
                    className="centerCol"
                  >
                    POS{sortIndicator("position")}
                  </th>
                  <th
                    onClick={() => clickSort("classYear")}
                    style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                    title="Sort"
                    className="centerCol"
                  >
                    YR{sortIndicator("classYear")}
                  </th>
                  <th
                    onClick={() => clickSort("gp")}
                    style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                    title="Sort"
                    className={`centerCol${isOffenseTab || isDefenseTab ? " gDividerLeft" : ""}`}
                  >
                    G{sortIndicator("gp")}
                  </th>

                  {colsForTab.map((c, idx) => {
                    const isTdStart = idx === 0;
                    const isScoreStart = idx === 4;
                    return (
                      <th
                        key={c.key}
                        onClick={() => clickSort(c.key)}
                        style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                        title={c.fullLabel}
                        className={`${isTdStart || isScoreStart ? "tableGroupDivider " : ""}statCol`}
                      >
                        {c.label}
                        {sortIndicator(c.key)}
                      </th>
                    );
                  })}
                </tr>
              </>
            ) : (
              <tr>
                <th style={{ whiteSpace: "nowrap", textAlign: "center" }}>RNK</th>
                <th style={{ whiteSpace: "nowrap", textAlign: "left" }}>#</th>
                <th
                  onClick={() => clickSort("playerName")}
                  style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                  title="Sort"
                  className="playerStatsNameCol"
                >
                  NAME{sortIndicator("playerName")}
                </th>
                  <th
                    onClick={() => clickSort("position")}
                    style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                    title="Sort"
                    className="centerCol"
                  >
                    POS{sortIndicator("position")}
                  </th>
                <th
                  onClick={() => clickSort("classYear")}
                  style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                  title="Sort"
                  className="centerCol"
                >
                  YR{sortIndicator("classYear")}
                </th>
                <th
                  onClick={() => clickSort("gp")}
                  style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                  title="Sort"
                  className={`centerCol${
                    isOffenseTab || isDefenseTab || isScoringTab || isPuntingTab ? " gDividerLeft" : ""
                  }`}
                >
                    G{sortIndicator("gp")}
                </th>

                {colsForTab.map((c, idx) => (
                  <th
                    key={c.key}
                    onClick={() => clickSort(c.key)}
                    style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                    title={c.fullLabel}
                    className={`${isOffenseTab && idx === 0 ? "noDividerAfterG " : ""}statCol`}
                  >
                    {c.label}
                    {sortIndicator(c.key)}
                  </th>
                ))}
              </tr>
            )}
          </thead>
          <tbody>
            {displayedRows.map((r, idx) => (
              <tr key={`${r.pgid}-${r.seasonYear}`}>
                <td
                  data-label="RNK"
                  className="centerCol"
                  style={{ color: "var(--muted)", fontVariantNumeric: "tabular-nums" }}
                >
                  {rankLabels[idx]}
                </td>
                <td data-label="#" style={{ textAlign: "left" }}>
                  <span
                    style={{
                      display: "inline-block",
                      minWidth: 28,
                      color: "var(--muted)",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {r.jerseyNumber != null ? `#${r.jerseyNumber}` : ""}
                  </span>
                </td>
                <td data-label="Player" className="playerStatsNameCol">
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                    {r.tgid && r.logoUrl ? (
                      <Link
                        to={`/team/${r.tgid}`}
                        style={{ color: "inherit", textDecoration: "none" }}
                        title={r.teamName}
                      >
                        <img
                          className="teamLogo"
                          src={r.logoUrl}
                          alt=""
                          loading="lazy"
                          referrerPolicy="no-referrer"
                        />
                      </Link>
                    ) : null}
                    {r.playerUid ? (
                      <ProfileLink
                        to={`/player/${r.playerUid}`}
                        state={{ seasonYear }}
                        style={{ color: "inherit", textDecoration: "none" }}
                      >
                        {r.playerNameBase || r.playerName}
                      </ProfileLink>
                    ) : (
                      <span>{r.playerNameBase || r.playerName}</span>
                    )}
                    {r.teamAbbr ? (
                      <span className="playerInlineTeamAbbr">
                        {r.teamAbbr}
                      </span>
                    ) : null}
                  </span>
                </td>
                  <td
                    data-label="POS"
                    className={`${
                      isReturnsTab ? "tableGroupDivider " : ""
                    }centerCol`}
                  >
                    {positionLabel(r.position)}
                  </td>
                <td data-label="YR" className="centerCol">{classLabel(r.classYear)}</td>
                <td
                  data-label="G"
                  className={`centerCol${isOffenseTab || isDefenseTab || isPuntingTab ? " gDividerLeft" : ""} dividerAfter`}
                >
                  {Number.isFinite(getGpForTab(r, normalizeTab(tab)))
                    ? getGpForTab(r, normalizeTab(tab))
                    : ""}
                </td>
                {colsForTab.map((c, idx) => {
                  const isKickoffStart = idx === 0;
                  const isPuntStart = idx === 5;
                  const isTdStart = idx === 0;
                  const isScoreStart = idx === 4;
                  const isTackleStart = idx === 0;
                  const isIntStart = idx === 3;
                  const isFumbleStart = idx === 7;
                  const isDefenseScoreStart = idx === 10;
                  const isFgStart = idx === 0;
                  const isXpStart = idx === 4;
                  const isGroupStart = isReturnsTab
                    ? isKickoffStart || isPuntStart
                    : isScoringTab
                      ? isTdStart || isScoreStart
                      : isDefenseTab
                        ? (isIntStart || isFumbleStart || isDefenseScoreStart)
                        : isKickingTab
                          ? isFgStart || isXpStart
                          : false;
                  const rawValue = valueForStat(r, c.key, tab);
                  const displayValue = isScoringTab && !Number.isFinite(rawValue)
                    ? "0"
                    : formatStat(rawValue, c.key);
                  return (
                    <td
                      key={c.key}
                      data-label={c.fullLabel || c.label}
                      className={`${isGroupStart ? "tableGroupDivider " : ""}${
                        c.key === "defPDef" || c.key === "defInt" || c.key === "defFF"
                          ? "noDividerBelow1024 "
                          : ""
                      }${isDefenseTab && idx === 0 ? "noDividerAfterG " : ""}statCol`}
                    >
                      {displayValue}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {visibleCount < tabRows.length ? (
        <div style={{ marginTop: 12 }}>
          <button
            className="toggleBtn"
              onClick={() => setVisibleCount((cur) => cur + 100)}
            >
              Load 100 more
            </button>
        </div>
      ) : null}
    </div>
  );
}
