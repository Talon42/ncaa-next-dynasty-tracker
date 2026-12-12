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

function AwardBadges({ honors, logos }) {
  const groups = new Map();
  for (const { label, awardName, conferenceId } of honors) {
    const key = awardName ? `award:${awardName}` : conferenceId == null ? "all-american" : `conference:${conferenceId}`;
    let badge = groups.get(key);
    if (!badge) {
      const url = awardName ? logos?.awards.get(awardName.toLowerCase())
        : conferenceId == null ? ALL_AMERICAN_LOGO_URL
        : conferenceLogoFor(logos?.conferences, conferenceId, getConferenceName(conferenceId));
      groups.set(key, badge = { url, awardName, labels: [] });
    }
    badge.labels.push(label);
  }

  return <div className="schoolAwardMarks">
    {[...groups].map(([key, { url, awardName, labels }]) =>
      <AwardBadge key={key} url={url} awardName={awardName} labels={labels} />)}
  </div>;
}

function AwardBadge({ url, awardName, labels }) {
  const [dismissed, setDismissed] = useState(false);
  const label = labels.join(", ");
  const mark = <AwardMark key={url} url={url} />;
  return <span className="schoolAwardBadge" data-tooltip-dismissed={dismissed || undefined}
    onMouseLeave={() => setDismissed(false)} onBlur={() => setDismissed(false)}
    onKeyDown={(event) => { if (event.key === "Escape") setDismissed(true); }}>
    {awardName
      ? <ProfileLink className="schoolAwardTrigger" to={`/award/${encodeURIComponent(awardName)}`} aria-label={label}>{mark}</ProfileLink>
      : <span className="schoolAwardTrigger" role="img" tabIndex={0} aria-label={label}>{mark}</span>}
    <span className="schoolAwardTooltip" aria-hidden="true">
      {labels.map((text) => <span key={text}>{text}</span>)}
    </span>
  </span>;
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
  const render = ({ player, honors, name }) => <li key={player.playerUid}>
    <div className="playerIdentityText">
      <DashboardPlayerLink playerUid={player.playerUid} year={year} name={name} />
      <span className="playerIdentitySecondary">{playerRosterLine(player).join(" · ")}</span>
    </div>
    <AwardBadges honors={honors} logos={logos} />
  </li>;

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
