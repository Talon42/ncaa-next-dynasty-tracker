import { PLAYER_IDS_PER_TEAM } from "../playerRosterIds";

const SECTIONS = [
  ["PSOF", "Passing", [["sacm", "CMP"], ["saat", "ATT"], ["saya", "YDS"], ["satd", "TD"], ["sain", "INT"], ["sasa", "SACK"]]],
  ["PSOF", "Rushing", [["suat", "ATT"], ["suya", "YDS"], ["sutd", "TD"], ["sufu", "FUM"]]],
  ["PSOF", "Receiving", [["scca", "REC"], ["scya", "YDS"], ["sctd", "TD"], ["scdr", "DROP"]]],
  ["PSDE", "Defense", [["sdta", "TKL"], ["sdtl", "TFL"], ["slsk", "SACK"], ["ssin", "INT"], ["sdpd", "PD"], ["slff", "FF"], ["slfr", "FR"], ["ssdt", "TD"]]],
  ["PSKI", "Kicking", [["skfm", "FGM"], ["skfa", "FGA"], ["skfl", "LONG"], ["skem", "XPM"], ["skea", "XPA"]]],
  ["PSKI", "Punting", [["spat", "PUNT"], ["spya", "YDS"], ["spln", "LONG"], ["sppt", "IN20"]]],
  ["PSKP", "Kick and Punt Returns", [["srka", "KR"], ["srky", "KR YDS"], ["srkt", "KR TD"], ["srpa", "PR"], ["srpy", "PR YDS"], ["srpt", "PR TD"]]],
  ["PSOL", "Offensive Line", [["sopa", "PANCAKES"], ["sosa", "SACKS ALLOWED"]]],
];

export default function SeniorBowlStats({ game }) {
  const { names, tables } = game.playerBoxScore;
  const teamNames = new Map([
    [Number(game.leftTgid), game.leftName],
    [Number(game.rightTgid), game.rightName],
  ]);

  return (
    <details style={{ marginTop: 16 }}>
      <summary>{game.seasonYear} Senior Bowl player stats</summary>
      {SECTIONS.map(([table, title, columns]) => {
        const rows = (tables[table] ?? []).filter((row) => columns.some(([key]) => Number(row[key])));
        if (!rows.length) return null;
        return (
          <div key={title} className="tableWrap" style={{ overflowX: "auto" }}>
            <h3>{title}</h3>
            <table className="table statsTable">
              <thead>
                <tr>
                  <th>Player</th>
                  <th>Team</th>
                  {columns.map(([key, label]) => <th key={key}>{label}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr key={`${row.pgid}-${index}`}>
                    <td>{names[row.pgid] || `Player ${row.pgid}`}</td>
                    <td>{teamNames.get(Math.floor(Number(row.pgid) / PLAYER_IDS_PER_TEAM)) || "-"}</td>
                    {columns.map(([key]) => <td key={key}>{row[key] ?? "-"}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </details>
  );
}
