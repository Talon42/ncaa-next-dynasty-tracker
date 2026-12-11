import ProfileLink from "../../components/football/ProfileLink";
import RecordSchool from "./RecordSchool";

const categories = ["Offense", "Defense", "Special teams"];
const format = (value) => value.toLocaleString("en-US", { maximumFractionDigits: 1 });

function groupPerformances(holders) {
  const players = new Map();
  for (const holder of holders) {
    // The game archive does not have permanent player IDs for standouts. Never
    // merge appearances across seasons using a reused roster slot.
    const key = JSON.stringify([holder.seasonYear, holder.teamId, holder.sourcePlayerId, holder.name]);
    const player = players.get(key) ?? { key, name: holder.name, appearances: [] };
    player.appearances.push(holder);
    players.set(key, player);
  }
  return [...players.values()];
}

function OpponentGame({ holder, teams, logos }) {
  const { week, awayTgid, homeTgid } = holder.game;
  const game = [holder.seasonYear, week, awayTgid, homeTgid].map(encodeURIComponent).join("/");
  return <div className="schoolRecordGame">
    <span className="schoolRecordOpponent">
      <span aria-hidden="true">vs.</span>
      <RecordSchool name={teams.get(holder.opponentId) || "Opponent unavailable"}
        teamId={holder.opponentId} year={holder.seasonYear} logos={logos} />
    </span>
    <ProfileLink className="schoolRecordGameDate" to={`/game/${game}`}>
      {holder.seasonYear} · Week {week}
    </ProfileLink>
  </div>;
}

export default function SchoolGameRecords({ marks, teams, logos }) {
  return <section className="schoolGameRecords" aria-label="School individual-game records">
    <table className="table">
      <colgroup><col className="schoolRecordMetricCol" /><col className="schoolRecordValueCol" />
        <col className="schoolRecordNameCol" /><col /></colgroup>
      <thead><tr>
        <th scope="col">Record</th><th scope="col" className="statCol">Mark</th>
        <th scope="col">Player</th><th scope="col">Game</th>
      </tr></thead>
      {categories.map((category) => {
        const group = marks.filter((row) => row.group === category);
        const showMissingFieldGoals = category === "Special teams" && !group.some((row) => row.metric === "fgm");
        return <tbody key={category} aria-label={category}>
          <tr className="schoolRecordDivider"><th scope="rowgroup" colSpan={4}>{category}</th></tr>
          {group.flatMap((row) => {
            const holders = groupPerformances(row.holders);
            return holders.map((player, index) => <tr key={`${row.key}:${player.key}`}
              className={index > 0 ? "schoolRecordSameMark" : undefined}>
              {index === 0 && <>
                <td rowSpan={holders.length}><strong>{row.label}</strong></td>
                <td className="statCol playerRecordValue" rowSpan={holders.length}>{format(row.mark.value)}</td>
              </>}
              <td>{player.name || "Player unavailable"}</td>
              <td>{player.appearances.map((holder) =>
                <OpponentGame key={holder.identity} holder={holder} teams={teams} logos={logos} />)}</td>
            </tr>);
          })}
          {showMissingFieldGoals && <tr>
            <td><strong>Field goals made</strong></td><td className="statCol">—</td>
            <td colSpan={2} className="schoolRecordUnavailable">No saved game totals</td>
          </tr>}
          {!group.length && !showMissingFieldGoals && <tr>
            <td colSpan={4} className="schoolRecordUnavailable">No saved {category.toLowerCase()} game totals</td>
          </tr>}
        </tbody>;
      })}
    </table>
  </section>;
}
