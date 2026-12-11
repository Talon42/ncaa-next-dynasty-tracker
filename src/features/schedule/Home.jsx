import { TEAM_LOGO_FALLBACK as FALLBACK_LOGO } from "../../components/football/teamLogoFallback";
import PageHeader from "../../components/PageHeader";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { db, getActiveDynastyId, getImportedSeasonYears } from "../../database/db";
import { loadTeamLogos } from "../../services/logoService";
import { CONFERENCES_BY_CGID, getConferenceName } from "../../domain/games/conferences";
import { normalizeSeasonYear, pickSeasonFromList, writeSeasonFilter } from "../../utils/seasonFilter";
import { buildRunningRecords, formatRecord } from "../../domain/games/runningRecords";
import { hasSeasonGameResult, isScheduledMatchup, isSeniorBowlTeam } from "../../domain/games/gameResults";
import { gameFinalRecords } from "../../domain/games/gameFinalRecords";
import { loadDynastyGames } from "../../services/dynastyGames";
import { normalizeView, readCachedViewPreference, readViewPreference, writeViewPreference } from "../../utils/viewPreference";
import { ScheduleCards, ScheduleTable } from "./ScheduleViews";
import { scheduleWeekForSelection } from "./scheduleWeekForSelection";

export default function Home({ activeSeasonYear, activeWeek } = {}) {
  const [params, setParams] = useSearchParams();
  // `undefined` while loading, `null` if loaded and none selected.
  const [dynastyId, setDynastyId] = useState(undefined);

  const [availableSeasons, setAvailableSeasons] = useState(null);
  const requestedSeason = normalizeSeasonYear(params.get("season"));
  const liveSeason = normalizeSeasonYear(activeSeasonYear);
  const seasonYear = pickSeasonFromList({ currentSeason: requestedSeason ?? liveSeason, availableSeasons }) ?? "";
  const [seasonWeeks, setSeasonWeeks] = useState(null);
  const availableWeeks = seasonWeeks?.year === seasonYear ? seasonWeeks.weeks : [];
  const weekReady = seasonWeeks?.year === seasonYear;
  const requestedWeek = params.get("week");
  const weekFilter = weekReady ? scheduleWeekForSelection(availableWeeks, requestedWeek,
    seasonYear === liveSeason ? activeWeek : null) : "All";
  const confFilter = params.get("conf") || "All";

  function selectFilters(changes) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value == null) next.delete(key);
      else next.set(key, value);
    }
    setParams(next, { replace: true });
  }
  const [savedView, setSavedView] = useState(null);
  const view = normalizeView(params.get("view")) ?? savedView ?? readCachedViewPreference({ dynastyId }) ?? "cards";
  function selectView(next) {
    selectFilters({ view: next });
    setSavedView(next);
    writeViewPreference({ page: "home", dynastyId, view: next }).catch(() => {});
  }

  const [rows, setRows] = useState([]);
  const [confOptions, setConfOptions] = useState([]);

  const viewButtonStyle = (active) => ({
    fontWeight: "var(--app-control-font-weight)",
    opacity: 1,
    color: active ? "var(--text)" : "var(--muted)",
    borderColor: active ? "rgba(211, 0, 0, 0.55)" : "var(--border)",
    background: active ? "rgba(211, 0, 0, 0.14)" : "var(--panel-elevated)",
    boxShadow: active ? "0 0 0 2px rgba(211, 0, 0, 0.14) inset" : "none",
  });

  const viewToggle = (
    <>
      <button
        className="toggleBtn"
        style={viewButtonStyle(view === "cards")}
        onClick={() => selectView("cards")}
      >
        Cards
      </button>
      <button
        className="toggleBtn"
        style={viewButtonStyle(view === "table")}
        onClick={() => selectView("table")}
      >
        Table
      </button>
    </>
  );

  useEffect(() => {
    (async () => {
      try {
        const id = await getActiveDynastyId();
        setDynastyId(id ?? null);
      } catch {
        setDynastyId(null);
      }
    })();
  }, []);

  useEffect(() => {
    if (!dynastyId) return;
    let alive = true;
    readViewPreference({ page: "home", dynastyId }).then((preference) => {
      if (alive && preference) setSavedView(preference);
    }).catch(() => {});
    return () => { alive = false; };
  }, [dynastyId]);

  useEffect(() => {
    if (seasonYear) writeSeasonFilter(seasonYear);
  }, [seasonYear]);

  useEffect(() => {
    if (!dynastyId) return;
    let alive = true;
    getImportedSeasonYears(dynastyId).then((years) => {
      if (alive) setAvailableSeasons(years);
    });
    return () => { alive = false; };
  }, [dynastyId]);

  useEffect(() => {
    if (!dynastyId || !seasonYear) return;
    let alive = true;
    loadDynastyGames(dynastyId, Number(seasonYear)).then((games) => {
      if (!alive) return;
      const weeks = [...new Set(games.filter(isScheduledMatchup).map((game) => game.week))]
        .filter(Number.isInteger).sort((a, b) => a - b);
      setSeasonWeeks({ year: seasonYear, weeks });
    });
    return () => { alive = false; };
  }, [dynastyId, seasonYear]);

  useEffect(() => {
    if (!dynastyId || seasonYear === "") {
      setRows([]);
      setConfOptions([]);
      return;
    }

    if (!weekReady) return;
    let alive = true;
    (async () => {
      const year = Number(seasonYear);

      const [gamesRaw, teamSeasonRows, teamLogoRows, overrideRows] = await Promise.all([
        loadDynastyGames(dynastyId, year),
        db.teamSeasons.where("[dynastyId+seasonYear]").equals([dynastyId, year]).toArray(),
        loadTeamLogos(dynastyId),
        db.logoOverrides.where({ dynastyId }).toArray(),
      ]);

      if (!alive) return;
      const nameByTgid = new Map(teamSeasonRows.map((t) => [t.tgid, `${t.tdna} ${t.tmna}`.trim()]));
      const confByTgid = new Map(teamSeasonRows.map((t) => [String(t.tgid), String(t.cgid ?? "")]));
      const rankByTgid = new Map(teamSeasonRows.flatMap((team) => {
        const rank = Number(team.tcrk);
        return rank >= 1 && rank <= 25 ? [[String(team.tgid), rank]] : [];
      }));
      const conferenceIds = teamSeasonRows
        .filter((t) => !isSeniorBowlTeam(t.tgid))
        .map((t) => String(t.cgid ?? ""))
        .filter(Boolean);
      const confIds = Array.from(new Set(conferenceIds))
        .sort((a, b) => Number(a) - Number(b))
        .map((id) => ({ id, name: getConferenceName(id) }));
      setConfOptions(confIds);
      const activeConference = confIds.some((conference) => conference.id === confFilter) ? confFilter : "All";
      const baseLogoByTgid = new Map(teamLogoRows.map((r) => [r.tgid, r.url]));
      const overrideByTgid = new Map(overrideRows.map((r) => [r.tgid, r.url]));

      const logoFor = (tgid) =>
        overrideByTgid.get(tgid) || baseLogoByTgid.get(tgid) || FALLBACK_LOGO;

      const running = buildRunningRecords({ games: gamesRaw, confByTgid });

      let games = gamesRaw;
      if (weekFilter !== "All") {
        const wf = Number(weekFilter);
        games = gamesRaw.filter((g) => g.week === wf);
      }
      if (activeConference !== "All") {
        games = games.filter((g) => {
          if (g.isExhibition) return false;
          const homeConf = confByTgid.get(String(g.homeTgid));
          const awayConf = confByTgid.get(String(g.awayTgid));
          return String(homeConf) === activeConference || String(awayConf) === activeConference;
        });
      }

      const sorted = games
        .slice()
        .sort((a, b) => a.week - b.week)
        .map((g) => {
          if (!isScheduledMatchup(g)) return null;
          const homeId = String(g.homeTgid);
          const awayId = String(g.awayTgid);
          const homeConfId = confByTgid.get(homeId);
          const awayConfId = confByTgid.get(awayId);
          const homeRec = running.getRecordAtWeek(homeId, g.week) || { w: 0, l: 0, t: 0, cw: 0, cl: 0, ct: 0 };
          const awayRec = running.getRecordAtWeek(awayId, g.week) || { w: 0, l: 0, t: 0, cw: 0, cl: 0, ct: 0 };
          const homeRecordText = formatRecord(homeRec);
          const awayRecordText = formatRecord(awayRec);
          const hasScore = g.homeScore != null && g.awayScore != null;
          const homeScoreNum = hasScore ? Number(g.homeScore) : null;
          const awayScoreNum = hasScore ? Number(g.awayScore) : null;
          const winner =
            hasScore && Number.isFinite(homeScoreNum) && Number.isFinite(awayScoreNum)
              ? homeScoreNum === awayScoreNum
                ? null
                : homeScoreNum > awayScoreNum
                  ? "home"
                  : "away"
              : null;
          const homeWins = winner === "home";
          const awayWins = winner === "away";
          const leftIsHome = homeWins || (!homeWins && !awayWins);
          const leftTgid = leftIsHome ? g.homeTgid : g.awayTgid;
          const rightTgid = leftIsHome ? g.awayTgid : g.homeTgid;
          const leftName = leftIsHome ? (nameByTgid.get(g.homeTgid) || `TGID ${g.homeTgid}`) : (nameByTgid.get(g.awayTgid) || `TGID ${g.awayTgid}`);
          const rightName = leftIsHome ? (nameByTgid.get(g.awayTgid) || `TGID ${g.awayTgid}`) : (nameByTgid.get(g.homeTgid) || `TGID ${g.homeTgid}`);
          const leftLogo = leftIsHome ? logoFor(g.homeTgid) : logoFor(g.awayTgid);
          const rightLogo = leftIsHome ? logoFor(g.awayTgid) : logoFor(g.homeTgid);
          const leftScore = leftIsHome ? (hasScore ? g.homeScore : "-") : (hasScore ? g.awayScore : "-");
          const rightScore = leftIsHome ? (hasScore ? g.awayScore : "-") : (hasScore ? g.homeScore : "-");
          const postgame = hasSeasonGameResult(g);
          const records = postgame ? gameFinalRecords(g, gamesRaw, confByTgid) : {};
          const cardRecord = (id, overall, confId, rec) => {
            if (g.isExhibition) return null;
            if (postgame) return records[id];
            const conference = CONFERENCES_BY_CGID[confId];
            return conference && conference !== "Independent"
              ? `${overall}, ${formatRecord({ w: rec.cw, l: rec.cl, t: rec.ct })} ${conference}`
              : overall;
          };
          const leftRecord = leftIsHome ? homeRecordText : awayRecordText;
          const rightRecord = leftIsHome ? awayRecordText : homeRecordText;
          return {
            seasonYear: year,
            week: g.week,
            bowlName: g.bowlName,
            isExhibition: g.isExhibition,
            homeTgid: g.homeTgid,
            awayTgid: g.awayTgid,
            homeName: nameByTgid.get(g.homeTgid) || `TGID ${g.homeTgid}`,
            awayName: nameByTgid.get(g.awayTgid) || `TGID ${g.awayTgid}`,
            result:
              hasScore ? `${g.homeScore} - ${g.awayScore}` : "-",
            homeLogo: logoFor(g.homeTgid),
            awayLogo: logoFor(g.awayTgid),
            homeScore: hasScore ? g.homeScore : "-",
            awayScore: hasScore ? g.awayScore : "-",
            winner,
            homeRank: !g.isExhibition ? rankByTgid.get(homeId) : undefined,
            awayRank: !g.isExhibition ? rankByTgid.get(awayId) : undefined,
            homeRecord: cardRecord(homeId, homeRecordText, homeConfId, homeRec),
            awayRecord: cardRecord(awayId, awayRecordText, awayConfId, awayRec),
            postgame,
            leftTgid,
            rightTgid,
            leftName,
            rightName,
            leftLogo,
            rightLogo,
            leftScore,
            rightScore,
            leftRecord: g.isExhibition ? "" : leftRecord,
            rightRecord: g.isExhibition ? "" : rightRecord,
          };
        })
        .filter(Boolean);

      setRows(sorted);
    })();
    return () => { alive = false; };
  }, [dynastyId, seasonYear, weekReady, weekFilter, confFilter]);

  const hasSeasons = Boolean(availableSeasons?.length);
  const seasonOptions = useMemo(() => (availableSeasons ?? []).map(String), [availableSeasons]);
  const weekOptions = useMemo(() => ["All", ...availableWeeks.map(String)], [availableWeeks]);
  const groupedRows = useMemo(() => {
    if (rows.length === 0) return [];
    if (weekFilter !== "All") {
      const weekNum = Number(weekFilter);
      return [{ week: Number.isFinite(weekNum) ? weekNum : null, rows }];
    }
    const groups = [];
    const byWeek = new Map();
    rows.forEach((row) => {
      if (!byWeek.has(row.week)) {
        byWeek.set(row.week, []);
        groups.push({ week: row.week, rows: byWeek.get(row.week) });
      }
      byWeek.get(row.week).push(row);
    });
    return groups;
  }, [rows, weekFilter]);

  const filterControls = (
    <>
      <select
        value={seasonYear}
        onChange={(e) => selectFilters({ season: e.target.value, week: null, conf: null })}
        disabled={!hasSeasons}
        aria-label="Season"
      >
        {!hasSeasons ? (
          <option value="">No seasons uploaded</option>
        ) : (
          seasonOptions.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))
        )}
      </select>

      <select
        value={confOptions.some(({ id }) => id === confFilter) ? confFilter : "All"}
        onChange={(e) => selectFilters({ conf: e.target.value })}
        disabled={!hasSeasons}
        aria-label="Conference"
      >
        <option value="All">All Conferences</option>
        {confOptions.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>

      <select
        value={weekFilter}
        onChange={(e) => selectFilters({ week: e.target.value })}
        disabled={!hasSeasons || availableWeeks.length === 0}
        aria-label="Week"
      >
        {weekOptions.map((w) => (
          <option key={w} value={w}>
            {w === "All" ? "All Weeks" : `Week ${w}`}
          </option>
        ))}
      </select>
    </>
  );

  if (dynastyId === undefined) {
    return null;
  }

  if (dynastyId === null) {
    return (
      <div>
        <PageHeader category="Schedule" title="Schedule / Results" />
        <p className="kicker">No dynasty loaded. Select a dynasty from the sidebar.</p>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        category="Schedule"
        context={seasonYear ? `${seasonYear} Season` : undefined}
        title="Schedule / Results"
      />

      <div className="playerStatsControlRow flexRowWrap">
        <div className="playerStatsFilters flexRowWrap">{filterControls}</div>
        <span className="playerStatsControlDivider" aria-hidden="true" />
        <div className="playerStatsViewToggle">{viewToggle}</div>
      </div>

      {availableSeasons == null || (hasSeasons && !weekReady) ? (
        <p className="kicker">Loading...</p>
      ) : !hasSeasons ? (
        <p className="kicker">
          No seasons imported yet for this dynasty. Use <b>Refresh Dynasty</b> to load your save.
        </p>
      ) : view === "table" ? (
        <ScheduleTable groups={groupedRows} />
      ) : (
        <ScheduleCards groupedRows={groupedRows} />
      )}
    </div>
  );
}

