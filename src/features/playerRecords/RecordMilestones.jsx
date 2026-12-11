import { useEffect, useMemo, useState } from "react";
import CardActionLink from "../../components/CardActionLink";
import ProfileLink from "../../components/football/ProfileLink";
import { db } from "../../database/db";
import { recordMetricLabel } from "../../domain/records/fbsRecordCatalog";

export function RecordHolder({ holder, names, teams }) {
  const school = teams?.get(holder.teamId);
  if (holder.game) {
    const { week, awayTgid, homeTgid } = holder.game;
    const game = [holder.seasonYear, week, awayTgid, homeTgid].map(encodeURIComponent).join("/");
    return <ProfileLink to={`/game/${game}`}>{holder.name || school || "Game box score"}</ProfileLink>;
  }
  if (!holder.playerUid && holder.teamId) return <ProfileLink to={`/team/${holder.teamId}?season=${holder.seasonYear}`}>
    {school || "School unavailable"}</ProfileLink>;
  const name = names.get(holder.playerUid);
  return name ? <ProfileLink to={`/player/${holder.playerUid}?season=${holder.seasonYear}`}>{name}</ProfileLink> :
    <span className="kicker">Player unavailable</span>;
}

export function useRecordHolderNames(dynastyId, marks) {
  const uids = useMemo(() => [...new Set(marks.flatMap((mark) => mark.holders.map((holder) => holder.playerUid).filter(Boolean)))], [marks]);
  const [result, setResult] = useState(null);
  useEffect(() => {
    let active = true;
    if (dynastyId && uids.length) db.playerIdentities.bulkGet(uids.map((uid) => [dynastyId, uid])).then((rows) => {
      if (active) setResult({ dynastyId, names: new Map(rows.filter(Boolean).map(({ playerUid, firstName, lastName }) =>
        [playerUid, [firstName, lastName].filter(Boolean).join(" ")])) });
    }).catch(() => {});
    return () => { active = false; };
  }, [dynastyId, uids]);
  return result?.dynastyId === dynastyId ? result.names : new Map();
}

function milestoneScope(scope, teams) {
  const fbs = { fbsSeason: "FBS single season", fbsCareer: "FBS career", fbsGame: "FBS game", fbsTeam: "FBS team season" };
  if (fbs[scope]) return fbs[scope];
  const [teamId, period] = scope.split("/");
  const schoolPeriod = { schoolCareer: "Career", schoolSeason: "Single season", schoolGame: "Game" };
  return period ? `${teams?.get(teamId) || "School"} · ${schoolPeriod[period]}` :
    scope === "career" ? "Dynasty career" : "Dynasty single season";
}

const format = (value) => value.toLocaleString("en-US", { maximumFractionDigits: 1 });

export default function RecordMilestones({ events, dynastyId, teams, home = false }) {
  const [limit, setLimit] = useState(home ? 4 : 3);
  const names = useRecordHolderNames(dynastyId, events);
  const grouped = useMemo(() => {
    const groups = new Map();
    for (const event of events) {
      const key = JSON.stringify([event.metric, event.value, event.previousValue, event.seasonYear,
        event.week, event.final, event.holders.map((holder) => holder.playerUid || holder.identity).sort()]);
      const group = groups.get(key);
      if (group) group.scopes.add(milestoneScope(event.scope, teams));
      else groups.set(key, { ...event, scopes: new Set([milestoneScope(event.scope, teams)]) });
    }
    return [...groups.values()].sort((a, b) => Number(b.scope.startsWith("fbs")) - Number(a.scope.startsWith("fbs")));
  }, [events, teams]);
  if (!grouped.length) return null;
  const shown = grouped.slice(0, limit);
  return (
    <section className="playerRecordMilestones" aria-label="Recent record changes">
      <div className="playerRecordMilestoneHeader">
        <h2>{home ? "New dynasty bests" : "Recent record changes"}</h2>
        {home && <CardActionLink to="/player-records">Player Records</CardActionLink>}
      </div>
      <ul>
        {shown.map((event) => <li key={`${event.key}:${event.week}`}>
          <div>
            <strong>{recordMetricLabel(event.metric)}</strong>
            <span className="kicker">{[...event.scopes].join(" · ")}</span>
          </div>
          <div>
            <strong className="playerRecordValue">{format(event.value)}</strong>
            <span className="kicker">Previous: {format(event.previousValue)}</span>
          </div>
          <div>
            <span>{event.holders.map((holder, index) => <span key={holder.identity}>{index > 0 ? ", " : ""}
              <RecordHolder holder={holder} names={names} teams={teams} /></span>)}</span>
            <span className="kicker">{event.seasonYear} · {event.final ? "Season final" :
              `First seen Week ${event.week}`}</span>
          </div>
        </li>)}
      </ul>
      {shown.length < grouped.length && <button className="cardActionButton" type="button" onClick={() => setLimit(limit + 8)}>
        Show {Math.min(8, grouped.length - limit)} more
      </button>}
    </section>
  );
}
