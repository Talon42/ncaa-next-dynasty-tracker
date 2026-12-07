import { Fragment, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { db, getActiveDynastyId, getImportedSeasonYears } from "../../database/db";
import { loadTeamLogos } from "../../services/logoService";
import { getConferenceName } from "../../domain/games/conferences";
import { getSeasonFromParamOrSaved, pickSeasonFromList, writeSeasonFilter } from "../../utils/seasonFilter";
import { buildRunningRecords, formatRecord } from "../../domain/games/runningRecords";
import { isScheduledMatchup, isSeniorBowlTeam } from "../../domain/games/gameResults";
import { loadDynastyGames } from "../../services/dynastyGames";
import MatchupTeamLink from "../../components/football/MatchupTeamLink";
import { SENIOR_BOWL_LOGO_URL } from "../../domain/games/postseasonMeta";
import { readCachedViewPreference, readViewFromSearch, readViewPreference, writeViewPreference } from "../../utils/viewPreference";

const FALLBACK_LOGO =
  "https://raw.githubusercontent.com/Talon42/ncaa-next-26/refs/heads/main/textures/SLUS-21214/replacements/general/conf-logos/a12c6273bb2704a5-9cc5a928efa767d0-00005993.png";

function TeamCell({ name, logoUrl }) {
  const [src, setSrc] = useState(logoUrl || FALLBACK_LOGO);

  useEffect(() => {
    setSrc(logoUrl || FALLBACK_LOGO);
  }, [logoUrl]);

  return (
    <div className="teamCell">
      <img
        className="teamLogo"
        src={src}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => {
          if (src !== FALLBACK_LOGO) setSrc(FALLBACK_LOGO);
        }}
      />
      <span>{name}</span>
    </div>
  );
}

export default function Home() {
  const location = useLocation();
  const navigate = useNavigate();
  // `undefined` while loading, `null` if loaded and none selected.
  const [dynastyId, setDynastyId] = useState(undefined);

  const [availableSeasons, setAvailableSeasons] = useState([]);
  const [seasonYear, setSeasonYear] = useState("");
  const [seasonsLoaded, setSeasonsLoaded] = useState(false);

  const [availableWeeks, setAvailableWeeks] = useState([]);
  const [weekFilter, setWeekFilter] = useState("All");
  const [confFilter, setConfFilter] = useState("All");
  const [view, setView] = useState("cards");
  const [viewReady, setViewReady] = useState(false);

  const [rows, setRows] = useState([]);
  const [confOptions, setConfOptions] = useState([]);

  const viewButtonStyle = (active) => ({
    fontWeight: "var(--app-control-font-weight)",
    opacity: 1,
    color: active ? "var(--text)" : "var(--muted)",
    borderColor: active ? "rgba(211, 0, 0, 0.55)" : "var(--border)",
    background: active ? "rgba(211, 0, 0, 0.14)" : "rgba(255, 255, 255, 0.03)",
    boxShadow: active ? "0 0 0 2px rgba(211, 0, 0, 0.14) inset" : "none",
  });

  const viewToggle = (
    <>
      <button
        className="toggleBtn"
        style={viewButtonStyle(view === "cards")}
        onClick={() => setView("cards")}
      >
        Cards
      </button>
      <button
        className="toggleBtn"
        style={viewButtonStyle(view === "table")}
        onClick={() => setView("table")}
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
    const params = new URLSearchParams(location.search);
    const season = params.get("season");
    const week = params.get("week");
    const conf = params.get("conf");
    const savedSeason = getSeasonFromParamOrSaved(season);
    if (savedSeason != null) setSeasonYear(savedSeason);

    if (week != null) setWeekFilter(week);
    if (conf) setConfFilter(conf);
  }, [location.search]);

  useEffect(() => {
    if (!dynastyId) return;
    setViewReady(false);
    let alive = true;
    (async () => {
      const fromSearch = readViewFromSearch(location.search);
      if (fromSearch) {
        setView(fromSearch);
        if (alive) setViewReady(true);
        return;
      }
      const saved = await readViewPreference({ page: "home", dynastyId });
      if (!alive) return;
      if (saved) setView(saved);
      setViewReady(true);
    })();
    return () => {
      alive = false;
    };
  }, [dynastyId, location.search]);

  useLayoutEffect(() => {
    if (!dynastyId) return;
    const fromSearch = readViewFromSearch(location.search);
    if (fromSearch) {
      setView(fromSearch);
      return;
    }
    const cached = readCachedViewPreference({ dynastyId });
    if (cached) setView(cached);
  }, [dynastyId, location.search]);

  useEffect(() => {
    if (!dynastyId || !viewReady) return;
    const normalizedView = view === "table" ? "table" : "cards";
    const params = new URLSearchParams(location.search);
    const current = params.get("view");
    if (normalizedView !== current) {
      params.set("view", normalizedView);
      navigate({ pathname: "/", search: `?${params.toString()}` }, { replace: true });
    }
    writeViewPreference({ page: "home", dynastyId, view: normalizedView });
  }, [dynastyId, view, navigate, location.search]);

  function renderScheduleTable(groups) {
    const resultWidth = 10;
    const recordWidth = 12;
    const teamWidth = (100 - resultWidth - recordWidth * 2) / 2;

    return (
      <div className="tableWrap">
        <table className="table postseasonTable">
          <colgroup>
            <col style={{ width: `${teamWidth}%` }} />
            <col style={{ width: `${recordWidth}%` }} />
            <col style={{ width: `${resultWidth}%` }} />
            <col style={{ width: `${teamWidth}%` }} />
            <col style={{ width: `${recordWidth}%` }} />
          </colgroup>
          <thead />
          <tbody>
            {groups.map((group, groupIdx) => (
              <Fragment key={group.week ?? "week"}>
                <tr className="scheduleWeekRow">
                  <th colSpan={5}>
                    <span className="scheduleWeekHeaderTop">Week {group.week ?? "-"}</span>
                  </th>
                </tr>
                <tr className="scheduleWeekHeader">
                  <th>Team</th>
                  <th>Record</th>
                  <th>Result</th>
                  <th>Team</th>
                  <th>Record</th>
                </tr>
                {group.rows.map((r, idx) => (
                  <tr key={`${r.week}-${idx}`}>
                    <td>
                      <MatchupTeamLink tgid={r.leftTgid} name={r.leftName} isExhibition={r.isExhibition} className="matchupTeam">
                        <TeamCell name={r.leftName} logoUrl={r.leftLogo} />
                      </MatchupTeamLink>
                    </td>
                    <td>{r.leftRecord || "-"}</td>
                    <td>
                      {r.isExhibition ? (
                        <span className="matchupTeam">
                          <img className="matchupLogo" src={SENIOR_BOWL_LOGO_URL} alt="" loading="lazy" />
                          {r.bowlName}
                        </span>
                      ) : null}
                      {r.leftScore ?? "-"} - {r.rightScore ?? "-"}
                    </td>
                    <td>
                      <MatchupTeamLink tgid={r.rightTgid} name={r.rightName} isExhibition={r.isExhibition} className="matchupTeam">
                        <TeamCell name={r.rightName} logoUrl={r.rightLogo} />
                      </MatchupTeamLink>
                    </td>
                    <td>{r.rightRecord || "-"}</td>
                  </tr>
                ))}
                {groupIdx < groups.length - 1 ? (
                  <tr className="scheduleWeekSpacer" aria-hidden="true">
                    <td colSpan={5} />
                  </tr>
                ) : null}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  useEffect(() => {
    if (!dynastyId) return;
    const params = new URLSearchParams(location.search);
    if (seasonYear !== "") {
      params.set("season", seasonYear);
      writeSeasonFilter(seasonYear);
    }
    if (weekFilter) params.set("week", weekFilter);
    if (confFilter) params.set("conf", confFilter);
    navigate({ pathname: "/", search: `?${params.toString()}` }, { replace: true });
  }, [dynastyId, seasonYear, weekFilter, confFilter, navigate, location.search]);

  useEffect(() => {
    if (dynastyId == null) {
      setAvailableSeasons([]);
      setSeasonYear("");
      setSeasonsLoaded(false);
      return;
    }

    let alive = true;
    setSeasonsLoaded(false);
    (async () => {
      const years = await getImportedSeasonYears(dynastyId);
      if (!alive) return;
      setAvailableSeasons(years);
      setSeasonsLoaded(true);

      const picked = pickSeasonFromList({ currentSeason: seasonYear, availableSeasons: years });
      if (picked != null && picked !== seasonYear) setSeasonYear(picked);
    })();
    return () => {
      alive = false;
    };
  }, [dynastyId, location.search, seasonYear, navigate]);

  useEffect(() => {
    if (!dynastyId || seasonYear === "") {
      setAvailableWeeks([]);
      setWeekFilter("All");
      return;
    }

    (async () => {
      const year = Number(seasonYear);
      const games = await loadDynastyGames(dynastyId, year);
      const weeks = Array.from(new Set(games.filter(isScheduledMatchup).map((g) => g.week))).sort(
        (a, b) => a - b
      );
      setAvailableWeeks(weeks);

      if (weekFilter !== "All" && !weeks.includes(Number(weekFilter))) {
        setWeekFilter("All");
      }
    })();
  }, [dynastyId, seasonYear, location.search]);

  useEffect(() => {
    if (!dynastyId || seasonYear === "") {
      setRows([]);
      setConfOptions([]);
      return;
    }

    (async () => {
      const year = Number(seasonYear);

      const [gamesRaw, teamSeasonRows, teamLogoRows, overrideRows] = await Promise.all([
        loadDynastyGames(dynastyId, year),
        db.teamSeasons.where("[dynastyId+seasonYear]").equals([dynastyId, year]).toArray(),
        loadTeamLogos(dynastyId),
        db.logoOverrides.where({ dynastyId }).toArray(),
      ]);

      const nameByTgid = new Map(teamSeasonRows.map((t) => [t.tgid, `${t.tdna} ${t.tmna}`.trim()]));
      const confByTgid = new Map(teamSeasonRows.map((t) => [String(t.tgid), String(t.cgid ?? "")]));
      const conferenceIds = teamSeasonRows
        .filter((t) => !isSeniorBowlTeam(t.tgid))
        .map((t) => String(t.cgid ?? ""))
        .filter(Boolean);
      const confIds = Array.from(new Set(conferenceIds))
        .sort((a, b) => Number(a) - Number(b))
        .map((id) => ({ id, name: getConferenceName(id) }));
      setConfOptions(confIds);
      if (confFilter !== "All" && !confIds.some((c) => c.id === String(confFilter))) {
        setConfFilter("All");
      }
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
      if (confFilter !== "All") {
        games = games.filter((g) => {
          if (g.isExhibition) return false;
          const homeConf = confByTgid.get(String(g.homeTgid));
          const awayConf = confByTgid.get(String(g.awayTgid));
          return String(homeConf) === String(confFilter) || String(awayConf) === String(confFilter);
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
          const homeConfName = getConferenceName(homeConfId);
          const awayConfName = getConferenceName(awayConfId);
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
          const leftRecord = leftIsHome ? homeRecordText : awayRecordText;
          const rightRecord = leftIsHome ? awayRecordText : homeRecordText;
          return {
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
            homeRecord: homeRecordText,
            awayRecord: awayRecordText,
            homeConfRecord: formatRecord({ w: homeRec.cw, l: homeRec.cl, t: homeRec.ct }),
            awayConfRecord: formatRecord({ w: awayRec.cw, l: awayRec.cl, t: awayRec.ct }),
            homeConfName,
            awayConfName,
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
  }, [dynastyId, seasonYear, weekFilter, confFilter, location.search]);

  const hasSeasons = availableSeasons.length > 0;
  const seasonOptions = useMemo(() => availableSeasons.map(String), [availableSeasons]);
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
        onChange={(e) => {
          const next = e.target.value;
          setSeasonYear(next);
          writeSeasonFilter(next);
        }}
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
        value={confFilter}
        onChange={(e) => setConfFilter(e.target.value)}
        disabled={!hasSeasons}
        aria-label="Conference"
      >
        <option value="All">All</option>
        {confOptions.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>

      <select
        value={weekFilter}
        onChange={(e) => setWeekFilter(e.target.value)}
        disabled={!hasSeasons || availableWeeks.length === 0}
        aria-label="Week"
      >
        {weekOptions.map((w) => (
          <option key={w} value={w}>
            {w}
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
        <div className="hrow">
          <h2>Schedule / Results</h2>
        </div>
        <p className="kicker">No dynasty loaded. Select a dynasty from the sidebar.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="hrow">
        <h2>Schedule / Results</h2>
      </div>

      <div className="playerStatsControlRow flexRowWrap">
        <div className="playerStatsFilters flexRowWrap">{filterControls}</div>
        <span className="playerStatsControlDivider" aria-hidden="true" />
        <div className="playerStatsViewToggle">{viewToggle}</div>
      </div>

      {!seasonsLoaded ? (
        <p className="kicker">Loading...</p>
      ) : !hasSeasons ? (
        <p className="kicker">
          No seasons imported yet for this dynasty. Use <b>Refresh Dynasty</b> to load your save.
        </p>
      ) : view === "table" ? (
        renderScheduleTable(groupedRows)
      ) : (
        <div className="matchupWeekGroups">
          {groupedRows.map((group, groupIdx) => (
            <section key={group.week ?? "week"} className="matchupWeekGroup">
              <div className="matchupWeekHeader">Week {group.week ?? "-"}</div>
              <div className="matchupGrid">
                {group.rows.map((r, idx) => (
                  <div key={`${r.week}-${idx}`} className="matchupCard">
                    {r.isExhibition ? (
                      <div className="matchupTeam">
                        <img className="matchupLogo" src={SENIOR_BOWL_LOGO_URL} alt="" loading="lazy" />
                        {r.bowlName}
                      </div>
                    ) : null}
                    <div className="matchupRow">
                      <MatchupTeamLink
                        tgid={r.awayTgid}
                        name={r.awayName}
                        isExhibition={r.isExhibition}
                        className="matchupTeam"
                      >
                        <img className="matchupLogo" src={r.awayLogo} alt="" loading="lazy" referrerPolicy="no-referrer" />
                        <span className="matchupTeamName">{r.awayName}</span>
                      </MatchupTeamLink>
                      <span className="matchupScore">
                        {r.awayScore}
                        {r.winner === "away" ? <span className="winnerCaret" aria-hidden="true" /> : null}
                      </span>
                    </div>
                    {!r.isExhibition ? (
                      <div className="matchupMeta">
                        ({r.awayRecord}, {r.awayConfRecord} {r.awayConfName})
                      </div>
                    ) : null}

                    <div className="matchupRow">
                      <MatchupTeamLink
                        tgid={r.homeTgid}
                        name={r.homeName}
                        isExhibition={r.isExhibition}
                        className="matchupTeam"
                      >
                        <img className="matchupLogo" src={r.homeLogo} alt="" loading="lazy" referrerPolicy="no-referrer" />
                        <span className="matchupTeamName">{r.homeName}</span>
                      </MatchupTeamLink>
                      <span className="matchupScore">
                        {r.homeScore}
                        {r.winner === "home" ? <span className="winnerCaret" aria-hidden="true" /> : null}
                      </span>
                    </div>
                    {!r.isExhibition ? (
                      <div className="matchupMeta">
                        ({r.homeRecord}, {r.homeConfRecord} {r.homeConfName})
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

