import CardActionLink from "../../components/CardActionLink";
import ProfileLink from "../../components/football/ProfileLink";
import { playerRosterLine } from "../../domain/players/playerStatsUtils";
import DashboardPlayerLink from "./DashboardPlayerLink";

const PREVIEW_LIMIT = 6;

export default function SchoolAwards({ recipients = [], names, year }) {
  const entries = recipients.map(({ player, honors }) => ({
    player, honors, name: names.get(player.playerUid) || "Unnamed player",
  })).sort((a, b) => a.honors[0].order - b.honors[0].order || a.name.localeCompare(b.name));
  const render = ({ player, honors, name }) => <li key={player.playerUid}>
    <div className="playerIdentityText">
      <DashboardPlayerLink playerUid={player.playerUid} year={year} name={name} />
      <span className="playerIdentitySecondary">{playerRosterLine(player).join(" · ")}</span>
      <div className="schoolAwardLabels">
        {honors.map(({ label, awardName }) => awardName
          ? <ProfileLink key={label} to={`/award/${encodeURIComponent(awardName)}`}>{label}</ProfileLink>
          : <span key={label}>{label}</span>)}
      </div>
    </div>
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
