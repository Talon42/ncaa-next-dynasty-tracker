import { Link } from "react-router-dom";
import { isSeniorBowlTeam } from "../gameResults";

export default function MatchupTeamLink({ tgid, name, isExhibition, linkDisabled = false, className, style, children }) {
  if (linkDisabled) {
    return <span className={className} style={style}>{children}</span>;
  }

  if (isExhibition || isSeniorBowlTeam(tgid)) {
    const label = !tgid || String(tgid) === "511" ? "TBD" : name;
    return <span className={className} style={style}>{label}</span>;
  }

  return (
    <Link to={`/team/${tgid}`} className={className} style={style} title="View team page">
      {children}
    </Link>
  );
}
