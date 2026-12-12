import { useEffect, useState } from "react";
import CardActionLink from "../../components/CardActionLink";
import ProfileLink from "../../components/football/ProfileLink";
import { TrophyGlyph } from "../../components/football/HonorGlyphs.jsx";
import { ALL_AMERICAN_LOGO_URL, conferenceLogoFor, loadAwardLogoMap, loadConferenceLogoMap } from "../../services/logoService";
import { getConferenceName } from "../../domain/games/conferences";
import { playerRosterLine } from "../../domain/players/playerStatsUtils";
import DashboardPlayerLink from "./DashboardPlayerLink";

const PREVIEW_LIMIT = 6;

function AwardMark({ url }) {
  const [failed, setFailed] = useState(false);
  return url && !failed ? <img src={url} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
    : <TrophyGlyph />;
}

export default function SchoolAwards({ recipients = [], names, year }) {
  const [logos, setLogos] = useState(null);
  const hasRecipients = recipients.length > 0;
  useEffect(() => {
    if (!hasRecipients) return;
    let active = true;
    Promise.all([loadAwardLogoMap(), loadConferenceLogoMap()]).then(([awards, conferences]) => {
      if (active) setLogos({ awards, conferences });
    }).catch(() => {});
    return () => { active = false; };
  }, [hasRecipients]);
  const entries = recipients.map(({ player, honors }) => ({
    player, honors, name: names.get(player.playerUid) || "Unnamed player",
  })).sort((a, b) => a.honors[0].order - b.honors[0].order || a.name.localeCompare(b.name));
  const render = ({ player, honors, name }) => {
    const marks = [...new Set(honors.map(({ order, awardName, conferenceId }) =>
      awardName ? logos?.awards.get(awardName.toLowerCase()) :
        conferenceId != null ? conferenceLogoFor(logos?.conferences, conferenceId, getConferenceName(conferenceId)) :
          order === 1 ? ALL_AMERICAN_LOGO_URL : undefined))];
    return <li key={player.playerUid}>
      <div className="playerIdentityText">
        <DashboardPlayerLink playerUid={player.playerUid} year={year} name={name} />
        <span className="playerIdentitySecondary">{playerRosterLine(player).join(" · ")}</span>
        <div className="schoolAwardLabels">
          {honors.map(({ label, awardName }) => awardName
            ? <ProfileLink key={label} to={`/award/${encodeURIComponent(awardName)}`}>{label}</ProfileLink>
            : <span key={label}>{label}</span>)}
        </div>
      </div>
      <div className="schoolAwardMarks" aria-hidden="true">
        {marks.map((url) => <AwardMark url={url} key={url ?? "trophy"} />)}
      </div>
    </li>;
  };

  return <section className="dynastyHomeTeamPane schoolAwards" aria-label="Player awards">
    <h4>Player awards</h4>
    {entries.length ? <>
      <ul>{entries.slice(0, PREVIEW_LIMIT).map(render)}</ul>
      {entries.length > PREVIEW_LIMIT && <details className="dynastyHomeDetails dynastyHomeTeamMore">
        <summary>Show {entries.length - PREVIEW_LIMIT} more players</summary>
        <ul>{entries.slice(PREVIEW_LIMIT).map(render)}</ul>
      </details>}
    </> : <p className="kicker">No player awards recorded this season yet.</p>}
    <CardActionLink to={`/player-awards?season=${year}`}>Player Awards</CardActionLink>
  </section>;
}
