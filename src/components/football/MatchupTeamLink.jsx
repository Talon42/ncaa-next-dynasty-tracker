import ProfileLink from "./ProfileLink";
import { isSeniorBowlTeam } from "../../domain/games/gameResults";

export default function MatchupTeamLink({ tgid, name, isExhibition, seasonYear, className, style, children }) {
  const staticClassName = [className, "tableNonInteractiveText"].filter(Boolean).join(" ");
  if (String(tgid ?? "") === "511") {
    return <span className={staticClassName} style={style}>{children}</span>;
  }

  if (isExhibition || isSeniorBowlTeam(tgid)) {
    const label = !tgid || String(tgid) === "511" ? "TBD" : name;
    return <span className={staticClassName} style={style}>{label}</span>;
  }

  return (
    <ProfileLink to={`/team/${tgid}${seasonYear != null ? `?season=${seasonYear}` : ""}`} className={className} style={style} title="View team page">
      {children}
    </ProfileLink>
  );
}
