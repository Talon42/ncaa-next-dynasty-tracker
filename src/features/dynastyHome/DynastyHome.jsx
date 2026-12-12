import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import CardActionLink from "../../components/CardActionLink";
import { useParams, useSearchParams } from "react-router-dom";
import DynastyScoreIdentity, { DynastyTeamRank } from "../../components/football/DynastyScoreIdentity";
import { GameBoxScoreButton } from "../gameBoxScore/GameBoxScore";
import GameTiming from "../../components/football/GameTiming";
import MatchupCard from "../../components/football/MatchupCard";
import ProfileLink from "../../components/football/ProfileLink";
import MatchupTeamLink from "../../components/football/MatchupTeamLink";
import DashboardPlayerLink from "./DashboardPlayerLink";
import PageHeader from "../../components/PageHeader";
import { db, getImportedSeasonYears } from "../../database/db";
import { isSeniorBowlTeam } from "../../domain/games/gameResults";
import { readSeasonFilter, writeSeasonFilter } from "../../utils/seasonFilter";
import { injuryDurationLabel } from "../../domain/players/injuryDuration";
import { playerRosterLine } from "../../domain/players/playerStatsUtils";
import { countCompletedGamesByTeam, hasSeasonGameResult, isAssignedMatchup } from "../../domain/games/gameResults";
import { getSpecialGameLabel } from "../../domain/games/namedRivalries";
import { isNationalChampionshipBowl } from "../../domain/games/postseasonMeta";
import { buildMagazineTeamAliases } from "../../domain/games/magazineMatchups";
import { getMagazineContext, magazineAwardNames, magazineGameRecords } from "./magazineContext";
import { magazineTeamSnapshot } from "./magazineTeamSnapshot";
import { loadDynastyGames } from "../../services/dynastyGames";
import { loadTeamLogos } from "../../services/logoService";
import { pickTeamPrimaryColor } from "../../services/teamColorService";
import TeamOverview from "./TeamOverview";
import RecruitCommitments from "./RecruitCommitments";
import RecordMilestones from "../playerRecords/RecordMilestones";
import { recordsForEdition, schoolRecordBaselineYear } from "../../domain/records/playerRecords";
import { loadHometownLookup } from "../../services/hometownService";
import { loadTeamAbbreviationIndex, matchTeamAbbreviation } from "../../services/abbreviationService";
import { groupSchoolAwards } from "./schoolAwardData.js";
import { teamDashboardStats } from "./teamDashboardStats";
import { activePollForEdition, featuredSeasonStats, pollForEdition, rankedTeamLeaders, schoolImpactPlayers, topRatedMatchupPlayers, topSeasonPlayers } from "./homeStats";
import { gameFinalRecords } from "../../domain/games/gameFinalRecords";
import { buildWeeklyEdition, getEditionWeeks, selectEditionPoll, selectHomeEdition } from "./weeklyEdition";

const weekLabel = (week) => week === 0 ? "Preseason" : `Week ${week}`;

function useSeasonYears(dynastyId, revision, profileTeamId) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    let active = true;
    if (dynastyId) {
      const years = profileTeamId
        ? db.teamSeasons.where("[dynastyId+tgid]").equals([dynastyId, profileTeamId]).primaryKeys()
          .then((keys) => [...new Set(keys.map(([, year]) => Number(year)))].filter(Number.isInteger).sort((a, b) => b - a))
        : getImportedSeasonYears(dynastyId);
      years.then(
        (years) => active && setResult({ dynastyId, profileTeamId, years }),
        () => active && setResult({ dynastyId, profileTeamId, error: true }),
      );
    }
    return () => { active = false; };
  }, [dynastyId, revision, profileTeamId]);
  return result?.dynastyId === dynastyId && result?.profileTeamId === profileTeamId ? result : null;
}

async function loadHomeStats(dynastyId, year, teams, teamIds, games, schoolOnly, awards, honors) {
  const rows = await db.playerSeasonStats.where("[dynastyId+seasonYear]").equals([dynastyId, year]).toArray();
  const allTeams = new Set(teams.map((team) => String(team.tgid)));
  const leaders = schoolOnly ? [] : topSeasonPlayers(rows, allTeams);
  const teamLeaders = schoolOnly ? rankedTeamLeaders(rows, allTeams, teamIds, countCompletedGamesByTeam(games)) : new Map();
  const matchupTeams = new Set(teamIds);
  for (const game of schoolOnly ? games : []) {
    if (game.isExhibition || !isAssignedMatchup(game)) continue;
    const away = String(game.awayTgid);
    const home = String(game.homeTgid);
    if (teamIds.has(away) || teamIds.has(home)) {
      matchupTeams.add(away);
      matchupTeams.add(home);
    }
  }
  const matchupPlayers = schoolOnly ? topRatedMatchupPlayers(rows, matchupTeams) : new Map();
  const players = new Map(rows.map((row) => [Number(row.pgid), row]));
  const impactPlayers = schoolOnly ? schoolImpactPlayers(teams, matchupTeams, players) : new Map();
  const schoolAwards = schoolOnly ? groupSchoolAwards({ roster: rows, teamIds, awards, honors }) : new Map();
  const categories = [...leaders, ...[...teamLeaders.values()].flat()];
  const uids = [...new Set([
    ...categories.flatMap((category) => category.players.map((player) => player.playerUid)),
    ...[...matchupPlayers.values(), ...impactPlayers.values()].flat().map((player) => player.playerUid),
    ...[...schoolAwards.values()].flat().map(({ player }) => player.playerUid),
  ])];
  const profiles = await db.playerIdentities.bulkGet(uids.map((uid) => [dynastyId, uid]));
  const names = new Map(uids.map((uid, index) => [uid,
    [profiles[index]?.firstName, profiles[index]?.lastName].filter(Boolean).join(" ")]));
  return { leaders, teamLeaders, matchupPlayers, impactPlayers, schoolAwards, names, players };
}

function useEditionData(dynastyId, year, revision, currentTeamIds, schoolOnly, profileTeamId) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!dynastyId || year == null) return undefined;
    let active = true;
    const scope = { dynastyId, seasonYear: year };
    async function load() {
      const [games, teams, coaches, logos, rawTeamStats, awards, honors, abbreviations, hometowns, logoOverrides] = await Promise.all([
        loadDynastyGames(dynastyId, year),
        db.teamSeasons.where(scope).toArray(),
        db.coaches.where(scope).toArray(),
        loadTeamLogos(dynastyId).catch(() => []),
        db.teamStats.where("[dynastyId+seasonYear]").equals([dynastyId, year]).toArray(),
        db.playerAwards.where("[dynastyId+seasonYear]").equals([dynastyId, year]).toArray().catch(() => []),
        schoolOnly ? db.playerAllAmericans2.where("[dynastyId+seasonYear]").equals([dynastyId, year]).toArray().catch(() => []) : [],
        schoolOnly ? null : loadTeamAbbreviationIndex().catch(() => null),
        loadHometownLookup().catch(() => null),
        schoolOnly ? db.logoOverrides.where({ dynastyId }).toArray() : [],
      ]);
      const controlled = coaches.filter((coach) => coach.isUser).map((coach) => coach.tgid);
      const controlledTeamIds = (controlled.length ? controlled : currentTeamIds ?? []).map(String);
      const teamIds = new Set(profileTeamId ? [profileTeamId] : controlledTeamIds);
      const stats = await loadHomeStats(dynastyId, year, teams, teamIds, games, schoolOnly, awards, honors).catch(() => null);
      const teamMetrics = schoolOnly ? teamDashboardStats({ teams, stats: rawTeamStats, games, teamIds }) : new Map();
      if (active) setResult({ dynastyId, year, schoolOnly, profileTeamId, games, teams, stats, teamMetrics, rawTeamStats, hometowns,
        teamAliases: buildMagazineTeamAliases(teams), awardNames: magazineAwardNames(awards),
        names: new Map(teams.map((team) => [String(team.tgid), team.tdna || team.tmna])),
        abbreviations: new Map(teams.map((team) => [String(team.tgid),
          matchTeamAbbreviation(team.tdna, abbreviations) || team.tmab || team.tsna])),
        conferences: new Map(teams.map((team) => [String(team.tgid), String(team.cgid ?? "")])),
        pollRanks: new Map(teams.flatMap((team) => {
          const rank = Number(team.tcrk);
          return rank >= 1 && rank <= 25 ? [[String(team.tgid), rank]] : [];
        })),
        dashboardTeamIds: [...teamIds],
        schoolCoaches: new Map(coaches.map((coach) => [String(coach.tgid), coach])),
        controlledCoaches: new Map(coaches.filter((coach) => coach.isUser).map((coach) => [String(coach.tgid), coach])),
        logos: new Map([...logos, ...logoOverrides].filter(Boolean).map((logo) => [String(logo.tgid), logo.url])),
      });
    }
    load().catch(() => { if (active) setResult({ dynastyId, year, schoolOnly, profileTeamId, error: true }); });
    return () => { active = false; };
  }, [dynastyId, year, revision, currentTeamIds, schoolOnly, profileTeamId]);
  return result?.dynastyId === dynastyId && result?.year === year && result?.schoolOnly === schoolOnly && result?.profileTeamId === profileTeamId ? result : null;
}

function useFeaturedSeasonPlayer(cover, data) {
  const [verified, setVerified] = useState(null);
  const row = cover?.featuredPlayerId != null && data?.stats?.players.get(Number(cover.featuredPlayerId));
  const playerUid = row && row.playerUid;
  const dynastyId = data?.dynastyId;
  useEffect(() => {
    let active = true;
    if (playerUid && dynastyId) {
      db.playerIdentities.get([dynastyId, playerUid]).then((identity) => {
        if (active) setVerified({ dynastyId, playerUid,
          name: [identity?.firstName, identity?.lastName].filter(Boolean).join(" ") });
      }, () => {});
    }
    return () => { active = false; };
  }, [playerUid, dynastyId]);
  if (!row || String(row.tgid) !== cover.teamId || verified?.playerUid !== playerUid ||
      verified?.dynastyId !== dynastyId || verified.name !== cover.featuredPlayer) return null;
  return row;
}

function useInjuryProfiles(snapshot, data) {
  const [resolved, setResolved] = useState(null);
  const dynastyId = data?.dynastyId;
  const players = data?.stats?.players;
  useEffect(() => {
    if (!dynastyId || !snapshot || !players) return;
    let active = true;
    const candidates = [...snapshot.players, ...(snapshot.additionalPlayers ?? [])].flatMap((injury) => {
      const row = players.get(Number(injury.sourcePlayerId));
      return row?.playerUid && String(row.tgid) === String(injury.teamId) ? [[injury, row.playerUid]] : [];
    });
    db.playerIdentities.bulkGet(candidates.map(([, uid]) => [dynastyId, uid])).then((identities) => {
      if (!active) return;
      const links = new Map();
      candidates.forEach(([injury, uid], index) => {
        const identity = identities[index];
        const name = [identity?.firstName, identity?.lastName].filter(Boolean).join(" ");
        if (name === injury.name) links.set(injury.sourcePlayerId, uid);
      });
      setResolved({ snapshot, dynastyId, players, links });
    }, () => {});
    return () => { active = false; };
  }, [snapshot, dynastyId, players]);
  return resolved && resolved.snapshot === snapshot && resolved?.dynastyId === dynastyId && resolved?.players === players
    ? resolved.links : new Map();
}

const displayName = (names, id) => names.get(String(id)) || `Team ${id}`;

function CoverGlyph() {
  return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
    <rect x="4" y="4" width="16" height="16" rx="1" /><path d="M8 8h8m-8 4h3m-3 4h8m-3-4h3" />
  </svg>;
}

function TeamMark({ teamId, logos, className }) {
  const src = logos.get(String(teamId));
  return src ? <img className={className} src={src} alt="" onError={(event) => { event.currentTarget.hidden = true; }} /> : null;
}

function CoverBoxScore({ periods, sides, names, logos, championship, records, ranks, year }) {
  const [away, home] = sides;
  const winner = Number(away.final) > Number(home.final) ? "away" :
    Number(home.final) > Number(away.final) ? "home" : null;
  return <div className="dynastyHomeBoxScroll">
    <table className="dynastyHomeCoverBoxScore"
      aria-label={championship ? "National Championship box score" : "Featured game box score"}>
      <thead><tr><th scope="col">Team</th>{periods.map(({ period }) =>
        <th scope="col" key={period}>{period <= 4 ? `Q${period}` : `OT${period > 5 ? period - 4 : ""}`}</th>
      )}<th scope="col">Final</th></tr></thead>
      <tbody>{sides.map(({ id, side, final }) =>
        <tr key={id}>
          <th scope="row"><MatchupTeamLink tgid={id} name={displayName(names, id)} seasonYear={year} className="playerIdentityText"><TeamMark teamId={id} logos={logos} />
            <DynastyScoreIdentity name={displayName(names, id)} rank={ranks.get(id)} record={records[id]} />
          </MatchupTeamLink></th>
          {periods.map((point) => <td key={point.period}>{point[side]}</td>)}
          <td><span className="dynastyHomeCoverFinalScore">{final}
            {winner === side && <span className="winnerCaret" aria-hidden="true" />}
          </span></td>
        </tr>
      )}</tbody>
    </table>
  </div>;
}

function MagazineCover({ cover, data, year, pollSnapshot }) {
  const { names, logos } = data;
  const featured = useFeaturedSeasonPlayer(cover, data);
  const playerStats = featuredSeasonStats(cover, featured);
  const playerDetails = featured ? playerRosterLine(featured).join(" · ") : "";
  const team = cover && names.get(cover.teamId);
  const [palette, setPalette] = useState(null);
  useEffect(() => {
    if (!team) return undefined;
    let active = true;
    pickTeamPrimaryColor(team).then((color) => {
      if (active) setPalette({ team, color });
    }).catch(() => {});
    return () => { active = false; };
  }, [team]);
  const primary = palette?.team === team ? palette?.color : undefined;
  const { game, award, record } = getMagazineContext(cover, data);
  const championship = game?.final && isNationalChampionshipBowl(game.label);
  const snapshot = !game && record && team ? magazineTeamSnapshot(cover, data, pollSnapshot) : null;
  const gameLabel = game && getSpecialGameLabel({
    bowlName: game.label, homeTgid: game.homeTeamId, awayTgid: game.awayTeamId,
  }, names);
  const sides = game ? [
    { id: game.awayTeamId, side: "away", final: game.awayScore },
    { id: game.homeTeamId, side: "home", final: game.homeScore },
  ] : [];
  return <section className="dynastyHomeCover" aria-labelledby="dynasty-home-cover"
    style={primary ? { "--dynasty-cover-primary": primary } : undefined}>
    <div className="dynastyHomeCoverBody">
      <div className="dynastyHomeCoverStory">
        <h2 className="dynastyHomeKicker" id="dynasty-home-cover"><CoverGlyph /> <span>Athalon Sports{team && <> · <ProfileLink to={`/team/${cover.teamId}?season=${year}`}>{team}</ProfileLink></>}</span></h2>
        {cover && <TeamMark teamId={cover.teamId} logos={logos} className="teamLogoWatermark" />}
        {cover ? <>
          <h3>{cover.headline}</h3>
          {cover.summary && <p>{cover.summary}</p>}
          {cover.featuredPlayer && <div className="dynastyHomeCoverFeature">
            <span>Featured player</span><strong><DashboardPlayerLink playerUid={featured?.playerUid} year={year} name={cover.featuredPlayer} /></strong>
            {playerDetails && <span className="dynastyHomeCoverPlayerDetails">{playerDetails}</span>}
          </div>}
          {award && <div className="dynastyHomeCoverFeature">
            <span>Award spotlight</span><ProfileLink to={`/award/${encodeURIComponent(award)}`}>{award}</ProfileLink>
          </div>}
          {!!playerStats.length && <div className="dynastyHomeCoverStats">
            <dl aria-label={`${year} season totals`} title={`${year} season totals`}>{playerStats.map(({ stat, label, value }) =>
              <div key={stat}><dt>{label}</dt><dd>{value.toLocaleString("en-US")}</dd></div>
            )}</dl>
          </div>}
        </> : <p className="kicker">No magazine cover was saved for this week.</p>}
      </div>
      {game && <div className="dynastyHomeCoverGame">
        {game.final && <GameBoxScoreButton seasonYear={year} game={{ ...game, eventLabel: gameLabel,
          awayTgid: game.awayTeamId, homeTgid: game.homeTeamId,
          awayName: displayName(names, game.awayTeamId), homeName: displayName(names, game.homeTeamId),
        }} />}
        {gameLabel && <div className="dynastyHomeKicker">{gameLabel}</div>}
        {game.final ? <CoverBoxScore periods={game.periods ?? []} sides={sides} names={names} logos={logos}
          championship={championship} year={year} ranks={data.pollRanks} records={magazineGameRecords(game, data.games, data.conferences)} />
          : <div className="dynastyHomeCoverTeams">{sides.map(({ id }) =>
          <div key={id}><TeamMark teamId={id} logos={logos} /><MatchupTeamLink tgid={id} seasonYear={year} name={displayName(names, id)} className="playerIdentityPrimary">{displayName(names, id)}</MatchupTeamLink>
            <span className="dynastyHomeCoverSide">{id === game.awayTeamId ? "Away" : "Home"}</span>
          </div>
        )}</div>}
        <GameTiming kickoffMinutes={game.kickoffMinutes} showKickoffLabel />
      </div>}
      {snapshot && <div className="dynastyHomeCoverGame dynastyHomeCoverTeamContext">
        <div className="dynastyHomeKicker">Team snapshot</div>
        <div className="dynastyHomeCoverTeams"><div>
          <TeamMark teamId={cover.teamId} logos={logos} />
          <span className="dynastyHomeScoreName">
            {snapshot.poll && <DynastyTeamRank {...snapshot.poll} />}
            <ProfileLink className="playerIdentityPrimary" title={team} to={`/team/${cover.teamId}?season=${year}`}>{team}</ProfileLink>
          </span>
          <strong title={`Record through ${weekLabel(cover.week)}`}>{record}</strong>
        </div></div>
        {!!snapshot.stats.length && <dl className="dynastyHomeMagazineTeamRanks">{snapshot.stats.map(({ label, rank, title }) =>
          <div key={label} title={title}><dt>{label}</dt><dd>#{rank}</dd></div>
        )}</dl>}
      </div>}
    </div>
  </section>;
}

function LeagueMatchup({ game, data, year }) {
  const final = hasSeasonGameResult(game);
  const records = final ? gameFinalRecords(game, data.games, data.conferences) : {};
  const matchup = {
    week: game.week,
    awayRecord: records[game.awayTgid], homeRecord: records[game.homeTgid],
    awayTgid: game.awayTgid, homeTgid: game.homeTgid,
    awayName: displayName(data.names, game.awayTgid), homeName: displayName(data.names, game.homeTgid),
    awayLogo: data.logos.get(String(game.awayTgid)), homeLogo: data.logos.get(String(game.homeTgid)),
    awayRank: data.pollRanks.get(String(game.awayTgid)), homeRank: data.pollRanks.get(String(game.homeTgid)),
    awayScore: final ? game.awayScore : null, homeScore: final ? game.homeScore : null,
    kickoffMinutes: game.kickoffMinutes,
    eventLabel: getSpecialGameLabel(game, data.names),
    winner: !final || game.awayScore === game.homeScore ? null : game.awayScore > game.homeScore ? "away" : "home",
  };
  return <MatchupCard matchup={matchup} compact seasonYear={year} />;
}

function ExpandableRows({ items, label, render, visibleCount = 5 }) {
  return <>
    <ul>{items.slice(0, visibleCount).map(render)}</ul>
    {items.length > visibleCount && <details className="dynastyHomeDetails">
      <summary>Show {items.length - visibleCount} more {label}</summary>
      <ul>{items.slice(visibleCount).map(render)}</ul>
    </details>}
  </>;
}

function LeagueMatchupGroup({ games, data, year, title, week, showHeading = true }) {
  return <section className="dynastyHomeMatchupGroup" aria-label={title} aria-description={weekLabel(week)}>
    {showHeading && <h3 className="dynastyHomeKicker">{title}</h3>}
    <ul className="dynastyHomeMatchups">{games.map((game) =>
      <li key={`${game.week}:${game.homeTgid}:${game.awayTgid}`}><LeagueMatchup game={game} data={data} year={year} /></li>
    )}</ul>
  </section>;
}

function LeagueUpdates({ games, matchups, data, finalsWeek, week, year, isPreseason }) {
  const groups = useRef(null);
  const [columns, setColumns] = useState(1);
  const [expanded, setExpanded] = useState(false);
  const hasFinals = games.length > 0;
  const hasUpcoming = matchups.length > 0;
  useLayoutEffect(() => {
    const element = groups.current;
    // Both groups use equal tracks; read the actual track width after responsive layout.
    const update = () => {
      const width = parseFloat(getComputedStyle(element).gridTemplateColumns) || element.clientWidth;
      // The fourth and fifth columns need wider cards for rankings, records and scores.
      setColumns(width >= 1180 ? 5 : width >= 960 ? 4 : Math.min(3, Math.max(1, Math.floor((width + 6) / 176))));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasFinals, hasUpcoming]);
  const visibleCount = columns * 2;
  const hiddenCount = Math.max(0, games.length - visibleCount) + Math.max(0, matchups.length - visibleCount);
  const visible = (items) => expanded ? items : items.slice(0, visibleCount);
  const scheduleUrl = `/schedule?season=${year}${isPreseason ? "" : `&week=${week}`}`;
  return <section className="dynastyHomeLeague" aria-labelledby="dynasty-home-league"
    aria-description="Rankings use the latest Coaches Poll for this season.">
    <div className="dynastyHomeLeagueHeader">
      <div>
        <h2 id="dynasty-home-league">Top 25 around the league</h2>
      </div>
      <div className="dynastyHomeLeagueActions">
        {(hiddenCount > 0 || expanded) && <button type="button" className="cardActionButton"
          aria-expanded={expanded} aria-controls="dynasty-home-league-games" onClick={() => setExpanded(!expanded)}>
          {expanded ? "Show fewer games" : `Show ${hiddenCount} more games`}
        </button>}
        <CardActionLink to={scheduleUrl}>Schedule / Results</CardActionLink>
      </div>
    </div>
    <div className="dynastyHomeLeagueGroups" id="dynasty-home-league-games" ref={groups}
      style={{ "--dynasty-home-score-columns": columns }}>
      {hasFinals && <LeagueMatchupGroup games={visible(games)} data={data} year={year} title="Final scores" week={finalsWeek} showHeading={false} />}
      {hasUpcoming && <LeagueMatchupGroup games={visible(matchups)} data={data} year={year} title="Upcoming games" week={week} />}
      {!hasFinals && !hasUpcoming && <p className="dynastyHomeLeagueNote kicker">{isPreseason ? "Regular-season play has not started in this edition." :
        (data.pollRanks.size ? "No Top 25 matchups are available for this week." : "No Coaches Poll is available for this season.")}</p>}
    </div>
  </section>;
}

function NotableInjuries({ snapshot, logos, year, injuryProfiles }) {
  return <section className="dynastyHomeDigest dynastyHomeInjuries" aria-labelledby="dynasty-home-injuries">
    <h2 id="dynasty-home-injuries">Notable injuries</h2>
    {snapshot ? <>
      {snapshot.players.length ? <ExpandableRows items={snapshot.players} label="players" render={(player) =>
        <li key={player.sourcePlayerId ?? `${player.teamId}:${player.name}:${player.position}`}>
          <TeamMark teamId={player.teamId} logos={logos} />
          <div className="dynastyHomeInjuryPlayer playerIdentityText">
            <DashboardPlayerLink playerUid={injuryProfiles.get(player.sourcePlayerId)} year={year} name={player.name} />
            <span className="playerIdentitySecondary">{[...playerRosterLine(player), player.teamName].filter(Boolean).join(" · ")}</span>
          </div>
          <strong aria-label={`${player.overall} overall`}>{player.overall}</strong>
          <span className="dynastyHomeInjuryDuration">{injuryDurationLabel(player)}</span>
        </li>
      } /> : <p className="kicker">No notable injuries on the report.</p>}
    </> : <p className="kicker">No injury report was saved for this edition.</p>}
  </section>;
}

function SeasonLeaders({ data, year }) {
  const categories = data.stats?.leaders.filter(({ players }) => players.length) ?? [];
  return <section className="dynastyHomeDigest dynastyHomeLeaders" aria-labelledby="dynasty-home-leaders">
    <h2 id="dynasty-home-leaders">Season leaders</h2>
    {categories.length ? <div className="dynastyHomeLeaderGrid">
      {categories.map(({ key, title, players }) => <div key={key}>
        <h3 className="dynastyHomeKicker">{title}</h3>
        <ol>{players.map(({ playerUid, teamId, pgid, value }) => {
          const player = data.stats.names.get(playerUid) || "Unnamed player";
          const team = displayName(data.names, teamId);
          const roster = playerRosterLine(data.stats.players.get(Number(pgid)) ?? {}).join(" · ");
          return <li key={playerUid}>
            <TeamMark teamId={teamId} logos={data.logos} />
            <div className="playerIdentityText">
              <DashboardPlayerLink playerUid={playerUid} name={player} year={year} />
              <span className="playerIdentitySecondary dynastyHomeLeaderDetails">
                {roster && <><span className="dynastyHomeLeaderRoster">{roster}</span>{" · "}</>}
                <ProfileLink title={team} to={`/team/${teamId}?season=${year}`}>{team}</ProfileLink>
              </span>
            </div>
            <strong>{value.toLocaleString("en-US")}</strong>
          </li>;
        })}</ol>
      </div>)}
    </div> : <p className="kicker">No season stats are available yet.</p>}
  </section>;
}

function PollTile({ snapshot, week, year, data }) {
  const [choice, setChoice] = useState(null);
  const { ap, bowl } = pollForEdition(snapshot, week);
  const active = activePollForEdition(bowl, choice);
  const rankings = active === "bowl" ? bowl : ap;
  return <section className="dynastyHomeDigest dynastyHomePoll" aria-labelledby="dynasty-home-poll">
    <div className="dynastyHomePollHeader">
      <h2 id="dynasty-home-poll">{active === "bowl" ? "Bowl rankings" : "AP Top 25"}</h2>
      {!!bowl.length && <select aria-label="Ranking poll" value={active} onChange={(event) => setChoice(event.target.value)}>
        <option value="ap">AP Top 25</option><option value="bowl">Bowl rankings</option>
      </select>}
    </div>
    {rankings.length ?
      <ol className="dynastyHomePollList" role="list" aria-labelledby="dynasty-home-poll">
        {rankings.map(({ teamId, rank }) => {
          const team = displayName(data.names, teamId);
          return <li key={teamId}><strong>#{rank}</strong><TeamMark teamId={teamId} logos={data.logos} />
            <ProfileLink className="playerIdentityPrimary" title={team} to={`/team/${teamId}?season=${year}`}>{team}</ProfileLink>
          </li>;
        })}
      </ol> : <p className="kicker">No AP rankings available for this edition.</p>}
  </section>;
}

export function TeamDashboardPage({ dynasty }) {
  const { tgid } = useParams();
  if (!tgid || isSeniorBowlTeam(tgid)) return <p className="kicker">No school profile is available for this team.</p>;
  return <DynastyHome key={tgid} dynasty={dynasty} schoolOnly profileTeamId={String(tgid)} />;
}

export default function DynastyHome({ dynasty, schoolOnly = false, profileTeamId = null }) {
  const [params, setParams] = useSearchParams();
  const revision = dynasty?.lastDynastyImport?.id;
  const seasons = useSeasonYears(dynasty?.id, revision, profileTeamId);
  const years = seasons?.years ?? [];
  const loaded = dynasty?.loadedSaveStatus ?? dynasty?.lastDynastyImport;
  const currentYear = years.includes(loaded?.seasonYear) ? loaded.seasonYear : Math.max(...years);
  const requestedYear = Number(profileTeamId ? params.get("season") ?? readSeasonFilter() : params.get("editionSeason"));
  const year = (!schoolOnly || profileTeamId) && years.includes(requestedYear)
    ? requestedYear : (Number.isFinite(currentYear) ? currentYear : null);
  const isLoadedYear = loaded?.seasonYear === year;
  const dataRevision = schoolOnly ? dynasty?.dynastyPhase?.importedAt ?? revision : revision;
  const data = useEditionData(dynasty?.id, year, dataRevision, isLoadedYear ? loaded?.userTeamIds : undefined, schoolOnly, profileTeamId);
  const covers = dynasty?.magazineEditions?.[year];
  const archiveWeek = dynasty?.seasonCoverage?.[year]?.week;
  const seasonPolls = dynasty?.dynastyPolls?.[year];
  const throughWeek = isLoadedYear && Number.isInteger(loaded.week) ? loaded.week : Math.max(
    ...(Number.isInteger(archiveWeek) ? [archiveWeek] : []),
    ...(!schoolOnly && Number.isInteger(seasonPolls?.week) ? [seasonPolls.week] : []),
    ...(profileTeamId && data ? [0] : []),
    ...Object.keys(covers ?? {}).map(Number),
    ...(data?.games ?? []).filter(hasSeasonGameResult).map((game) => game.week),
  );
  const weeks = getEditionWeeks({ games: data?.games ?? [], covers, throughWeek,
    pollEditions: schoolOnly ? null : seasonPolls?.editions });
  const recruiting = dynasty?.offseasonRecruiting?.[year];
  const currentRecruitingWeek = isLoadedYear ? loaded?.recruitingWeek : profileTeamId ? recruiting?.week : null;
  const { week, recruitingWeek, recruitingWeeks, value: editionValue } =
    selectHomeEdition(weeks, recruiting, currentRecruitingWeek, schoolOnly ? null : params.get("editionWeek"));
  const schoolBaseline = schoolRecordBaselineYear(dynasty);
  const milestones = useMemo(() => recordsForEdition(dynasty?.playerRecordWatch, year, week, {
    schoolAfterYear: schoolBaseline, benchmarkOnly: true,
  }), [dynasty?.playerRecordWatch, year, week, schoolBaseline]);
  const snapshot = dynasty?.injuryEditions?.[year]?.[week] ??
    (dynasty?.injurySnapshot?.seasonYear === year && dynasty?.injurySnapshot?.week === week ? dynasty.injurySnapshot : null);
  const injuryProfiles = useInjuryProfiles(snapshot, data);
  const isCurrent = isLoadedYear && currentYear === year &&
    (recruitingWeek == null ? !currentRecruitingWeek && week === loaded?.week : recruitingWeek === currentRecruitingWeek);
  const weeklyPolls = !schoolOnly && recruitingWeek == null;
  const pollSnapshot = weeklyPolls ? selectEditionPoll(seasonPolls, week) : seasonPolls;
  const pollsByTeam = weeklyPolls && (Array.isArray(pollSnapshot?.coaches) || (seasonPolls && !pollSnapshot))
    ? new Map((pollSnapshot?.coaches ?? []).map(({ teamId, rank }) => [String(teamId), rank]))
    : data?.pollRanks;
  const editionData = pollsByTeam === data?.pollRanks ? data : { ...data, pollRanks: pollsByTeam };
  const editionNote = weeklyPolls && !isCurrent && editionValue && data?.stats
    ? "Stats reflect the latest data saved for this season." : null;
  const title = recruitingWeek != null ? `Recruiting · Week ${recruitingWeek}` :
    isCurrent && loaded?.label ? loaded.label : week == null ? "Dynasty Home" : weekLabel(week);
  const edition = data?.games && week != null ? buildWeeklyEdition({
    games: data.games, covers, week, userTeamIds: data.dashboardTeamIds, pollRanks: pollsByTeam, isHistorical: !isCurrent, isPreseason: week === 0,
  }) : null;

  function selectSeason(event) {
    const selected = event.target.value;
    if (profileTeamId) writeSeasonFilter(selected);
    setParams(profileTeamId ? { season: selected } : { editionSeason: selected }, { replace: true });
  }
  function selectWeek(event) {
    setParams({ editionSeason: String(year), editionWeek: event.target.value }, { replace: true });
  }

  return <div className="dynastyHome">
    <div className="dynastyHomeHeading">
      <PageHeader category={profileTeamId ? "Personnel" : schoolOnly ? "Dynasty" : "Dynasty Home"}
        context={year != null ? (schoolOnly ? `${year} Season · ${title}` : `${year} Season`) : undefined}
        title={profileTeamId ? "Team Page" : schoolOnly ? "My School" : title} />
      {profileTeamId && edition && <div className="dynastyHomeControls">
        <label>Season<select value={year} onChange={selectSeason}>
          {years.map((item) => <option key={item} value={item}>{item}</option>)}
        </select></label>
      </div>}
      {!schoolOnly && edition && <div className="dynastyHomeControls">
        {years.length > 1 && <label>Season<select value={year} onChange={selectSeason}>
          {[...years].sort((a, b) => b - a).map((item) => <option key={item} value={item}>{item}</option>)}
        </select></label>}
        <label>Edition<select value={editionValue} onChange={selectWeek}>
          {recruitingWeeks.map((item) => <option key={`recruiting-${item}`} value={`recruiting-${item}`}>
            Recruiting Week {item}{item === currentRecruitingWeek ? " (current)" : ""}
          </option>)}
          {weeks.map((item) => <option key={item} value={item}>
            {isLoadedYear && !currentRecruitingWeek && item === loaded?.week ? `${loaded.label || weekLabel(item)} (current)` : weekLabel(item)}
          </option>)}
        </select></label>
      </div>}
    </div>
    {editionNote && edition && <p className="dynastyHomeEditionContext">{editionNote}</p>}
    {seasons?.error || data?.error ? <p role="alert">Could not load the weekly edition. Try opening Dynasty Home again.</p> :
      !dynasty || (seasons && year == null) ? <p className="kicker">{profileTeamId
        ? "No seasons have been imported for this school." : "Connect a dynasty save and choose Refresh Dynasty to get your first weekly edition."}</p> :
      !data ? <p className="kicker" role="status">Loading dynasty…</p> :
      !edition ? <p className="kicker">There is no weekly history for this season yet.</p> :
      <>
        <TeamOverview teams={edition.teams} data={editionData} year={year} editionWeek={week} isPreseason={week === 0} snapshot={snapshot} injuryProfiles={injuryProfiles}
          savePhase={isCurrent ? dynasty?.dynastyPhase?.name : null} recruitingWeek={recruitingWeek}
          recruitingArchive={recruiting} currentRecruitingWeek={currentRecruitingWeek} saveLabel={isCurrent ? loaded?.label : null}
          isCurrent={isCurrent} inSeasonCommitmentArchive={dynasty.inSeasonRecruitCommitments?.[year]}
          compact={!schoolOnly} profileTeam={Boolean(profileTeamId)} />
        {!schoolOnly && <>
          <MagazineCover cover={edition.cover} data={editionData} year={year} pollSnapshot={pollSnapshot} />
          {milestones.length > 0 && <RecordMilestones key={`records:${year}:${week}`} events={milestones}
            dynastyId={dynasty.id} teams={data.names} logos={data.logos} home />}
          {recruitingWeek != null && <RecruitCommitments data={data} year={year} recruitingWeek={recruitingWeek}
            rows={recruiting?.commitmentWeeks?.[recruitingWeek]} />}
          {(recruitingWeek == null || edition.leagueFinals.length > 0 || edition.leagueMatchups.length > 0) &&
            <LeagueUpdates key={`${year}:${week}`} games={edition.leagueFinals} matchups={edition.leagueMatchups} data={editionData}
              finalsWeek={edition.finalsWeek} week={week} year={year} isPreseason={week === 0} />}
          <div className="dynastyHomeDigestGrid">
            <SeasonLeaders data={data} year={year} />
            <PollTile snapshot={pollSnapshot} week={week} year={year} data={data} />
            <NotableInjuries snapshot={snapshot} logos={data.logos} year={year} injuryProfiles={injuryProfiles} />
            {recruitingWeek == null && <RecruitCommitments data={data} year={year}
              rows={dynasty.inSeasonRecruitCommitments?.[year]?.weeks?.[week]} />}
          </div>
        </>}
      </>}
  </div>;
}
