import ProfileLink from "../../components/football/ProfileLink";
import { TEAM_LOGO_FALLBACK as FALLBACK_TEAM_LOGO } from "../../components/football/teamLogoFallback";
import { useState } from "react";
import { getVal } from "./teamStatValues";

function TeamCell({ name, logoUrl, rank }) {
  const [src, setSrc] = useState(logoUrl || FALLBACK_TEAM_LOGO);

  const rankValue = Number(rank);
  const showRank = Number.isFinite(rankValue) && rankValue > 0 && rankValue <= 25;

  return (
    <div className="teamCell">
      <img
        className="teamLogo"
        src={src}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => {
          if (src !== FALLBACK_TEAM_LOGO) setSrc(FALLBACK_TEAM_LOGO);
        }}
      />
      <span className="teamCellName">
        <span className="teamNameText">{name}</span>
        {showRank ? (
          <span className="teamRankBadge" title="Coach's Poll Rank">
            #{rankValue}
          </span>
        ) : null}
      </span>
    </div>
  );
}

export default function TeamStatsTable({
  colsForTab, isOffenseTab, isDefenseTab, isEfficiencyTab, clickSort,
  sortIndicator, sortedRows, rankLabels,
}) {
  return (
    <div>
      <div className="tableWrap statsTableWrap" tabIndex={0}>
         <table className="table statsTable teamStatsTable">
         <colgroup>
           <col className="teamStatsRankWidth" />
           <col className="teamColWidth" />
           {colsForTab.map((c) => (
             <col key={`col-${c.key}`} className="statColWidth" />
           ))}
         </colgroup>
         <thead>
            {isOffenseTab ? (
              <tr className="teamStatsGroupRow teamStatsGroupRowFull">
                <th colSpan={2}></th>
                <th colSpan={2} className="tableGroupHeader tableGroupDivider">TOTAL</th>
                <th colSpan={3} className="tableGroupHeader tableGroupDivider">PASSING</th>
                <th colSpan={3} className="tableGroupHeader tableGroupDivider">RUSHING</th>
                <th colSpan={2} className="tableGroupHeader tableGroupDivider">POINTS</th>
              </tr>
            ) : isDefenseTab ? (
              <>
                <tr className="teamStatsGroupRow teamStatsGroupRowFull">
                  <th colSpan={2}></th>
                  <th colSpan={2} className="tableGroupHeader tableGroupDivider">TOTAL</th>
                  <th colSpan={3} className="tableGroupHeader tableGroupDivider">PASSING</th>
                  <th colSpan={2} className="tableGroupHeader tableGroupDivider">RUSHING</th>
                  <th className="tableGroupHeader tableGroupDivider">POINTS</th>
                  <th colSpan={3} className="tableGroupHeader tableGroupDivider">TURNOVERS</th>
                </tr>
              </>
            ) : isEfficiencyTab ? (
              <tr className="teamStatsGroupRow teamStatsGroupRowFull">
                <th colSpan={2}></th>
                <th colSpan={6} className="tableGroupHeader tableGroupDivider">CONVERSIONS</th>
                <th colSpan={3} className="tableGroupHeader tableGroupDivider">RED ZONE OFFENSE</th>
                <th colSpan={3} className="tableGroupHeader tableGroupDivider">RED ZONE DEFENSE</th>
                <th colSpan={3} className="tableGroupHeader tableGroupDivider">PENALTIES</th>
              </tr>
            ) : null}
           <tr>
             <th scope="col" className="teamStatsRank" title="Rank for the selected sort. Teams tied on a stat share a rank.">RNK</th>
             <th
               className="teamCol"
               onClick={() => clickSort("teamName")}
               style={{
                 width: 190,
                 cursor: "pointer",
                 userSelect: "none",
                 whiteSpace: "nowrap",
                 paddingRight: 10,
               }}
               title="Sort"
             >
               TEAM{sortIndicator("teamName")}
             </th>

             {colsForTab.map((c, idx) => {
               const isTotalStart = idx === 0;
               const isPassingStart = isOffenseTab ? idx === 2 : idx === 2;
               const isRushingStart = isOffenseTab ? idx === 5 : idx === 5;
               const isPointsStart = isOffenseTab ? idx === 8 : idx === 7;
               const isTurnoversStart = isDefenseTab ? idx === 8 : false;
               const isConversionsStart = isEfficiencyTab ? idx === 0 : false;
               const isRedZoneOffStart = isEfficiencyTab ? idx === 6 : false;
               const isRedZoneDefStart = isEfficiencyTab ? idx === 9 : false;
               const isPenaltiesStart = isEfficiencyTab ? idx === 12 : false;
               const isGroupStart =
                 isOffenseTab
                   ? isTotalStart || isPassingStart || isRushingStart || isPointsStart
                   : isDefenseTab
                     ? isTotalStart ||
                       isPassingStart ||
                       isRushingStart ||
                       isPointsStart ||
                       isTurnoversStart
                     : isEfficiencyTab
                       ? isConversionsStart ||
                         isRedZoneOffStart ||
                         isRedZoneDefStart ||
                         isPenaltiesStart
                     : false;
               return (
                 <th
                   key={c.key}
                   className={`${idx === 0 ? "teamDivider " : ""}${isGroupStart ? "tableGroupDivider " : ""}statCol`}
                   onClick={() => clickSort(c.key)}
                   style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}
                   title={c.fullLabel}
                 >
                   {c.label}
                   {sortIndicator(c.key)}
                 </th>
               );
             })}
           </tr>
         </thead>
         <tbody>
           {sortedRows.map((r, index) => (
             <tr key={r.tgid}>
               <td className="teamStatsRank" data-label="RNK">{rankLabels[index]}</td>
               <td className="teamCol" data-label="Team">
                 <ProfileLink
                   to={`/team/${r.tgid}`}
                   style={{
                     color: "inherit",
                     textDecoration: "none",
                     display: "inline-block",
                   }}
                   title="View team page"
                 >
                  <TeamCell
                    key={`${r.tgid}-${r.logoUrl || ""}`}
                    name={r.teamName}
                    logoUrl={r.logoUrl}
                    rank={r.teamRank}
                  />
                 </ProfileLink>
               </td>

             {colsForTab.map((c, idx) => {
                 const isTotalStart = idx === 0;
                 const isPassingStart = isOffenseTab ? idx === 2 : idx === 2;
                 const isRushingStart = isOffenseTab ? idx === 5 : idx === 5;
                 const isPointsStart = isOffenseTab ? idx === 8 : idx === 7;
                 const isTurnoversStart = isDefenseTab ? idx === 8 : false;
                 const isConversionsStart = isEfficiencyTab ? idx === 0 : false;
                 const isRedZoneOffStart = isEfficiencyTab ? idx === 6 : false;
                 const isRedZoneDefStart = isEfficiencyTab ? idx === 9 : false;
                 const isPenaltiesStart = isEfficiencyTab ? idx === 12 : false;
                 const isGroupStart =
                   isOffenseTab
                     ? isTotalStart || isPassingStart || isRushingStart || isPointsStart
                     : isDefenseTab
                       ? isTotalStart ||
                         isPassingStart ||
                         isRushingStart ||
                         isPointsStart ||
                         isTurnoversStart
                       : isEfficiencyTab
                         ? isConversionsStart ||
                           isRedZoneOffStart ||
                           isRedZoneDefStart ||
                           isPenaltiesStart
                         : false;
               return (
                   <td
                   key={c.key}
                   className={`${idx === 0 ? "teamDivider " : ""}${isGroupStart ? "tableGroupDivider " : ""}statCol`}
                   data-label={c.fullLabel || c.label}
                 >
                   {getVal(r, c.key) ?? ""}
                 </td>
               );
             })}
             </tr>
           ))}
         </tbody>
       </table>
     </div>
    </div>
  );
}
