import { Fragment, useEffect, useState } from "react";
import MatchupTeamLink from "../../components/football/MatchupTeamLink";
import { SENIOR_BOWL_LOGO_URL } from "../../domain/games/postseasonMeta";

export const FALLBACK_LOGO =
  "https://raw.githubusercontent.com/Talon42/ncaa-next-26/refs/heads/main/textures/SLUS-21214/replacements/general/conf-logos/a12c6273bb2704a5-9cc5a928efa767d0-00005993.png";

function TeamCell({ name, logoUrl }) {
  const [src, setSrc] = useState(logoUrl || FALLBACK_LOGO);

  useEffect(() => {
    setSrc(logoUrl || FALLBACK_LOGO);
  }, [logoUrl]);

  return (
    <div className="teamCell">
      <img
        className="teamLogo"
        src={src}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => {
          if (src !== FALLBACK_LOGO) setSrc(FALLBACK_LOGO);
        }}
      />
      <span>{name}</span>
    </div>
  );
}

export function ScheduleTable({ groups }) {
  const resultWidth = 10;
  const recordWidth = 12;
  const teamWidth = (100 - resultWidth - recordWidth * 2) / 2;

  return (
    <div className="tableWrap">
      <table className="table postseasonTable">
        <colgroup>
          <col style={{ width: `${teamWidth}%` }} />
          <col style={{ width: `${recordWidth}%` }} />
          <col style={{ width: `${resultWidth}%` }} />
          <col style={{ width: `${teamWidth}%` }} />
          <col style={{ width: `${recordWidth}%` }} />
        </colgroup>
        <thead />
        <tbody>
          {groups.map((group, groupIdx) => (
            <Fragment key={group.week ?? "week"}>
              <tr className="scheduleWeekRow">
                <th colSpan={5}>
                  <span className="scheduleWeekHeaderTop">Week {group.week ?? "-"}</span>
                </th>
              </tr>
              <tr className="scheduleWeekHeader">
                <th>Team</th>
                <th>Record</th>
                <th>Result</th>
                <th>Team</th>
                <th>Record</th>
              </tr>
              {group.rows.map((r, idx) => (
                <tr key={`${r.week}-${idx}`}>
                  <td>
                    <MatchupTeamLink tgid={r.leftTgid} name={r.leftName} isExhibition={r.isExhibition} className="matchupTeam">
                      <TeamCell name={r.leftName} logoUrl={r.leftLogo} />
                    </MatchupTeamLink>
                  </td>
                  <td>{r.leftRecord || "-"}</td>
                  <td>
                    {r.isExhibition ? (
                      <span className="matchupTeam">
                        <img className="matchupLogo" src={SENIOR_BOWL_LOGO_URL} alt="" loading="lazy" />
                        {r.bowlName}
                      </span>
                    ) : null}
                    {r.leftScore ?? "-"} - {r.rightScore ?? "-"}
                  </td>
                  <td>
                    <MatchupTeamLink tgid={r.rightTgid} name={r.rightName} isExhibition={r.isExhibition} className="matchupTeam">
                      <TeamCell name={r.rightName} logoUrl={r.rightLogo} />
                    </MatchupTeamLink>
                  </td>
                  <td>{r.rightRecord || "-"}</td>
                </tr>
              ))}
              {groupIdx < groups.length - 1 ? (
                <tr className="scheduleWeekSpacer" aria-hidden="true">
                  <td colSpan={5} />
                </tr>
              ) : null}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ScheduleCards({ groupedRows }) {
  return (
    <div className="matchupWeekGroups">
      {groupedRows.map((group, groupIdx) => (
        <section key={group.week ?? "week"} className="matchupWeekGroup">
          <div className="matchupWeekHeader">Week {group.week ?? "-"}</div>
          <div className="matchupGrid">
            {group.rows.map((r, idx) => (
              <div key={`${r.week}-${idx}`} className="matchupCard">
                {r.isExhibition ? (
                  <div className="matchupTeam">
                    <img className="matchupLogo" src={SENIOR_BOWL_LOGO_URL} alt="" loading="lazy" />
                    {r.bowlName}
                  </div>
                ) : null}
                <div className="matchupRow">
                  <MatchupTeamLink
                    tgid={r.awayTgid}
                    name={r.awayName}
                    isExhibition={r.isExhibition}
                    className="matchupTeam"
                  >
                    <img className="matchupLogo" src={r.awayLogo} alt="" loading="lazy" referrerPolicy="no-referrer" />
                    <span className="matchupTeamName">{r.awayName}</span>
                  </MatchupTeamLink>
                  <span className="matchupScore">
                    {r.awayScore}
                    {r.winner === "away" ? <span className="winnerCaret" aria-hidden="true" /> : null}
                  </span>
                </div>
                {!r.isExhibition ? (
                  <div className="matchupMeta">
                    ({r.awayRecord}, {r.awayConfRecord} {r.awayConfName})
                  </div>
                ) : null}

                <div className="matchupRow">
                  <MatchupTeamLink
                    tgid={r.homeTgid}
                    name={r.homeName}
                    isExhibition={r.isExhibition}
                    className="matchupTeam"
                  >
                    <img className="matchupLogo" src={r.homeLogo} alt="" loading="lazy" referrerPolicy="no-referrer" />
                    <span className="matchupTeamName">{r.homeName}</span>
                  </MatchupTeamLink>
                  <span className="matchupScore">
                    {r.homeScore}
                    {r.winner === "home" ? <span className="winnerCaret" aria-hidden="true" /> : null}
                  </span>
                </div>
                {!r.isExhibition ? (
                  <div className="matchupMeta">
                    ({r.homeRecord}, {r.homeConfRecord} {r.homeConfName})
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
