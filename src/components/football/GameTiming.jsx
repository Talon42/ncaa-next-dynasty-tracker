import { formatKickoffTime } from "../../domain/games/kickoffTime";

export default function GameTiming({ kickoffMinutes, showKickoffLabel = false }) {
  const kickoff = formatKickoffTime(kickoffMinutes);
  return <div className="dynastyHomeGameTiming">
    {kickoff ? <time dateTime={kickoff.dateTime} title="Kickoff time from the dynasty save">{showKickoffLabel && "Kickoff · "}{kickoff.label}</time> :
      <span>Kickoff not listed</span>}
  </div>;
}
