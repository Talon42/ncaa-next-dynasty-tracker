import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ProfileLink from "../../components/football/ProfileLink";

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

export function approvalLabel(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return { text: "-", color: "inherit" };
  if (n <= 5) return { text: "Danger", color: "#c53b3b" };
  if (n <= 25) return { text: "Hot Seat", color: "#d77b2f" };
  if (n <= 49) return { text: "Warm", color: "#d8a118" };
  return { text: "Secure", color: "#2f9b4f" };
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
    <div className="tableWrap">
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
              style={{ width: 140, cursor: "pointer", userSelect: "none" }}
              title="Sort"
              className="statCol"
            >
              RECORD{sortIndicator("record")}
            </th>
            <th
              onClick={() => clickSort("winPct")}
              style={{ width: 120, cursor: "pointer", userSelect: "none" }}
              title="Sort"
                className="statCol"
            >
              WIN%{sortIndicator("winPct")}
            </th>
            <th
              onClick={() => clickSort("confRecord")}
              style={{ width: 160, cursor: "pointer", userSelect: "none" }}
              title="Sort"
              className="statCol"
            >
              CONF <span className="hideBelow1536">RECORD</span>{sortIndicator("confRecord")}
            </th>
            <th
              onClick={() => clickSort("confWinPct")}
              style={{ width: 120, cursor: "pointer", userSelect: "none" }}
              title="Sort"
                className="statCol"
            >
              WIN%{sortIndicator("confWinPct")}
            </th>
            <th
              onClick={() => clickSort("bowlRecord")}
              style={{ width: 140, cursor: "pointer", userSelect: "none" }}
              title="Sort"
              className="statCol"
            >
              BOWL <span className="hideBelow1536">RECORD</span>{sortIndicator("bowlRecord")}
            </th>
            <th
              onClick={() => clickSort("bowlWinPct")}
              style={{ width: 140, cursor: "pointer", userSelect: "none" }}
              title="Sort"
                className="statCol"
            >
              <span className="hideBelow1536">BOWL </span>WIN%{sortIndicator("bowlWinPct")}
            </th>
            <th
              onClick={() => clickSort("prestige")}
              style={{ width: 110, cursor: "pointer", userSelect: "none" }}
              title="Sort"
              className="statCol"
            >
              PRESTIGE{sortIndicator("prestige")}
            </th>
            <th
              onClick={() => clickSort("approval")}
              style={{ width: 110, cursor: "pointer", userSelect: "none" }}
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
                  <TeamCell name={r.teamName} logoUrl={r.teamLogo} />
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
                {Number.isFinite(Number(r.prestige)) ? Number(r.prestige) : "-"}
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
