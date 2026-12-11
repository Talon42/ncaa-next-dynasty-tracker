import { useEffect, useState } from "react";
import { pickTeamRatingAccentColor } from "../../services/teamColorService";

export default function ProfileOverallRating({ overall, teamName, children }) {
  const [accent, setAccent] = useState(null);
  useEffect(() => {
    let active = true;
    if (teamName) pickTeamRatingAccentColor(teamName).then((color) => {
      if (active) setAccent({ teamName, color });
    });
    return () => { active = false; };
  }, [teamName]);

  const color = accent?.teamName === teamName ? accent?.color : null;
  return (
    <div className="playerProfileOverallRating">
      <div className="playerProfileOverallTile" role="img"
        title={overall == null ? "Overall rating" : `Overall rating ${overall}`}
        aria-label={overall == null ? "Overall rating unavailable" : `Overall rating ${overall} out of 99`}
        style={color ? { "--profile-rating-accent": color } : undefined}>
        <div className="playerProfileOverallValue">{overall ?? "–"}</div>
        <div className="playerProfileOverallLabel">Overall</div>
      </div>
      {children}
    </div>
  );
}
