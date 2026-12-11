import { formatKickoffTime } from "../../domain/games/kickoffTime";

export default function GameTiming({ kickoffMinutes, showKickoffLabel = false }) {
  const kickoff = formatKickoffTime(kickoffMinutes);
  return <div className="dynastyHomeGameTiming">
    {kickoff ? <time dateTime={kickoff.dateTime} title="Kickoff time from the dynasty save">{showKickoffLabel && "Kickoff · "}{kickoff.label}</time> :
      <span>Kickoff not listed</span>}
    <span className="dynastyHomeTvCoverage" role="img" aria-label="Broadcast not listed" title="Local or national coverage is not listed in the dynasty schedule">
      <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
        <rect x="2" y="3" width="12" height="8" rx="1" />
        <path d="M5 13h6" />
      </svg>
      <span>Not listed</span>
    </span>
  </div>;
}
