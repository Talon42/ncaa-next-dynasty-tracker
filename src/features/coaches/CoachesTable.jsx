import { approvalLabel } from "./coachApproval";
import TeamCell from "../../components/football/TeamCell";
import { Link } from "react-router-dom";
import ProfileLink from "../../components/football/ProfileLink";
import StarGlyphs from "../../components/football/StarGlyphs";

function CoachPrestige({ value }) {
  const count = Math.trunc(Number(value));
  if (!Number.isFinite(count) || count < 1 || count > 6) return "-";
  return <StarGlyphs count={count} ariaLabel={`Prestige ${count} out of 6`} title={`Prestige: ${count}/6`} />;
}

function recordLabel(wins, losses) {
  if (!Number.isFinite(wins) || !Number.isFinite(losses)) return "-";
  return `${wins}-${losses}`;
}

function winPctLabel(value) {
  if (!Number.isFinite(value)) return "-";
  const raw = value.toFixed(3);
  return raw.startsWith("0") ? raw.slice(1) : raw;
}

function bowlRecordLabel(wins, losses) {
  if (!Number.isFinite(wins) || !Number.isFinite(losses)) return "-";
  return `${wins}-${losses}`;
}

export default function CoachesTable({ clickSort, sortIndicator, sortedRows }) {
  return (
    <div className="tableWrap" tabIndex={0}>
      <table className="table coachesTable">
        <thead>
          <tr>
            <th
              onClick={() => clickSort("coachName")}
              style={{ cursor: "pointer", userSelect: "none" }}
              title="Sort"
            >
              COACH{sortIndicator("coachName")}
            </th>
            <th
              onClick={() => clickSort("teamName")}
              style={{ cursor: "pointer", userSelect: "none" }}
              title="Sort"
              className="dividerAfter"
            >
              TEAM{sortIndicator("teamName")}
            </th>
            <th
              onClick={() => clickSort("record")}
              style={{ cursor: "pointer", userSelect: "none" }}
              title="Sort"
              className="statCol"
            >
              RECORD{sortIndicator("record")}
            </th>
            <th
              onClick={() => clickSort("winPct")}
              style={{ cursor: "pointer", userSelect: "none" }}
              title="Sort"
                className="statCol"
            >
              WIN%{sortIndicator("winPct")}
            </th>
            <th
              onClick={() => clickSort("confRecord")}
              style={{ cursor: "pointer", userSelect: "none" }}
              title="Sort"
              className="statCol"
            >
              CONF RECORD{sortIndicator("confRecord")}
            </th>
            <th
              onClick={() => clickSort("confWinPct")}
              style={{ cursor: "pointer", userSelect: "none" }}
              title="Sort"
                className="statCol"
            >
              WIN%{sortIndicator("confWinPct")}
            </th>
            <th
              onClick={() => clickSort("bowlRecord")}
              style={{ cursor: "pointer", userSelect: "none" }}
              title="Sort"
              className="statCol"
            >
              BOWL RECORD{sortIndicator("bowlRecord")}
            </th>
            <th
              onClick={() => clickSort("bowlWinPct")}
              style={{ cursor: "pointer", userSelect: "none" }}
              title="Sort"
                className="statCol"
            >
              BOWL WIN%{sortIndicator("bowlWinPct")}
            </th>
            <th
              onClick={() => clickSort("prestige")}
              style={{ cursor: "pointer", userSelect: "none" }}
              title="Sort"
              className="statCol"
            >
              PRESTIGE{sortIndicator("prestige")}
            </th>
            <th
              onClick={() => clickSort("approval")}
              style={{ cursor: "pointer", userSelect: "none" }}
              title="Sort"
              className="statCol"
            >
              APPROVAL{sortIndicator("approval")}
            </th>
          </tr>
        </thead>
        <tbody>
          {sortedRows.map((r) => (
            <tr key={`${r.ccid}-${r.tgid}`}>
              <td data-label="Coach">
                <ProfileLink to={`/coach/${r.ccid}`} style={{ color: "inherit", textDecoration: "none" }}>
                  {r.name || `Coach ${r.ccid}`}
                </ProfileLink>
              </td>
              <td data-label="Team" className="dividerAfter">
                {r.isNotHired ? (
                  <div className="tableNonInteractiveText">
                    <TeamCell name={r.teamName} logoUrl={r.teamLogo} />
                  </div>
                ) : (
                  <Link to={`/team/${r.tgid}`} style={{ color: "inherit", textDecoration: "none" }}>
                    <TeamCell name={r.teamName} logoUrl={r.teamLogo} />
                  </Link>
                )}
              </td>
              <td data-label="Record" className="statCol">
                {recordLabel(r.careerWins, r.careerLosses)}
              </td>
              <td data-label="Win%" className="statCol">
                {winPctLabel(r.winPct)}
              </td>
              <td data-label="Conf Record" className="statCol">
                {r.confRecord}
              </td>
              <td data-label="Conf Win%" className="statCol">
                {winPctLabel(r.confWinPct)}
              </td>
              <td data-label="Bowl Record" className="statCol">
                {bowlRecordLabel(r.bowlWins, r.bowlLosses)}
              </td>
              <td data-label="Bowl Win%" className="statCol">
                {winPctLabel(r.bowlWinPct)}
              </td>
              <td data-label="Prestige" className="statCol">
                <CoachPrestige value={r.prestige} />
              </td>
              <td data-label="Approval" className="statCol">
                {(() => {
                  const meta = approvalLabel(r.approval);
                  return <span style={{ color: meta.color, fontWeight: 700 }}>{meta.text}</span>;
                })()}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
