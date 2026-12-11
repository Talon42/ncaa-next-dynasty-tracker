import { GameBoxScoreButton } from "../gameBoxScore/GameBoxScore";
import MatchupCard from "../../components/football/MatchupCard";
import TeamCell from "../../components/football/TeamCell";
import { Fragment } from "react";
import MatchupTeamLink from "../../components/football/MatchupTeamLink";
import { SENIOR_BOWL_LOGO_URL } from "../../domain/games/postseasonMeta";

export function ScheduleTable({ groups }) {
  const resultWidth = 10;
  const recordWidth = 12;
  const teamWidth = (100 - resultWidth - recordWidth * 2) / 2;

  return (
    <div className="tableWrap" tabIndex={0}>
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
                    <MatchupTeamLink tgid={r.leftTgid} name={r.leftName} isExhibition={r.isExhibition} seasonYear={r.seasonYear} className="matchupTeam">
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
                    <GameBoxScoreButton game={r}>{r.leftScore ?? "-"} - {r.rightScore ?? "-"}</GameBoxScoreButton>
                  </td>
                  <td>
                    <MatchupTeamLink tgid={r.rightTgid} name={r.rightName} isExhibition={r.isExhibition} seasonYear={r.seasonYear} className="matchupTeam">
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
            {group.rows.map((r, idx) => <MatchupCard key={`${r.week}-${idx}`} matchup={r} />)}
          </div>
        </section>
      ))}
    </div>
  );
}
