import { TEAM_LOGO_FALLBACK as FALLBACK_LOGO } from "../../components/football/teamLogoFallback";
import PageHeader from "../../components/PageHeader";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { db, getActiveDynastyId } from "../../database/db";
import { getConferenceName } from "../../domain/games/conferences";
import { pickSeasonFromList, writeSeasonFilter } from "../../utils/seasonFilter";
import { loadConferenceLogoMap, loadPostseasonLogoMap, loadTeamLogos } from "../../services/logoService";
import { readCachedViewPreference, readViewFromSearch, readViewPreference, writeViewPreference } from "../../utils/viewPreference";
import { buildRunningRecords, formatRecord } from "../../domain/games/runningRecords";
import { identifyBowlGames } from "../../domain/games/gameResults";
import { createPostseasonLogoResolver, getCfpRound } from "../../domain/games/postseasonMeta";
import { renderBowlFilteredTable, renderMatchupCards } from "./PostseasonResults";
import PlayoffBracket from "./PlayoffBracket";

function playoffRoundForGame(game) {
  if (game?.isExhibition) return null;
  return getCfpRound(game);
}

export default function Postseason() {
  const location = useLocation();
  const navigate = useNavigate();
  const initialParams = new URLSearchParams(location.search);
  const initialTabParam = String(initialParams.get("tab") || "").trim();
  const initialTab =
    initialTabParam === "confChamp" || initialTabParam === "bowls" || initialTabParam === "bracket"
      ? initialTabParam
      : "confChamp";
  const initialSeasonParam = initialParams.get("season");
  const initialSeasonYear = initialSeasonParam === "All" ? "All" : initialSeasonParam || "";
  const initialView = readViewFromSearch(location.search) || "cards";
  // `undefined` while loading, `null` if loaded and none selected.
  const [dynastyId, setDynastyId] = useState(undefined);
  const [availableSeasons, setAvailableSeasons] = useState([]);
  const [seasonsLoaded, setSeasonsLoaded] = useState(false);
  const [seasonYear, setSeasonYear] = useState(initialSeasonYear);
  const [tab, setTab] = useState(initialTab);
  const [bowlFilter, setBowlFilter] = useState("");
  const [confFilter, setConfFilter] = useState("");
  const [view, setView] = useState(initialView);
  const [viewReady, setViewReady] = useState(false);
  const [rows, setRows] = useState([]);
  const [pendingChampionships, setPendingChampionships] = useState([]);
  const [playoffCols, setPlayoffCols] = useState({
    "CFP - Round 1": [],
    "CFP - Quarterfinals": [],
    "CFP - Semifinals": [],
    "National Championship": [],
  });
  const [postseasonLogoMap, setPostseasonLogoMap] = useState(new Map());
  const [confLogoMap, setConfLogoMap] = useState(new Map());
  const [loadingRows, setLoadingRows] = useState(false);
  const seasonContext = seasonYear === "All"
    ? "All Seasons"
    : seasonYear
      ? `${seasonYear} Season`
      : undefined;

  const viewButtonStyle = (active) => ({
    fontWeight: "var(--app-control-font-weight)",
    opacity: 1,
    color: active ? "var(--text)" : "var(--muted)",
    borderColor: active ? "rgba(211, 0, 0, 0.55)" : "var(--border)",
    background: active ? "rgba(211, 0, 0, 0.14)" : "var(--panel-elevated)",
    boxShadow: active ? "0 0 0 2px rgba(211, 0, 0, 0.14) inset" : "none",
  });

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

  const confNameForConfChamp = (bowlName) => {
    const raw = String(bowlName ?? "").trim();
    if (!raw) return "";
    if (!/championship$/i.test(raw)) return "";
    if (/national championship$/i.test(raw)) return "";

    const base = raw.replace(/\s*championship\s*$/i, "").trim();
    if (!base) return "";

    // Normalize common abbreviation variants to the names used elsewhere in the app.
    const upper = base.toUpperCase();
    if (upper === "AAC") return "American";
    if (upper === "B1G") return "Big Ten";
    if (upper === "BIG XII") return "Big 12";
    if (upper === "MWC") return "Mt West";

    return base;
  };

  const confOptions = useMemo(() => {
    if (tab !== "confChamp") return [];
    return Array.from(
      new Set(
        rows
          .map((r) => confNameForConfChamp(r.bowlName))
          .filter((name) => name && String(name).trim())
      )
    ).sort((a, b) => String(a).localeCompare(String(b)));
  }, [rows, tab]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const q = String(params.get("tab") || "").trim();
    if (q === "confChamp" || q === "bowls" || q === "bracket") {
      setTab(q);
    }
    const seasonParam = params.get("season");
    if (seasonParam === "All") {
      setSeasonYear("All");
    } else if (seasonParam) {
      setSeasonYear(seasonParam);
    }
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
      const saved = await readViewPreference({ page: "postseason", dynastyId });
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
      navigate({ pathname: "/postseason", search: `?${params.toString()}` }, { replace: true });
    }
    writeViewPreference({ page: "postseason", dynastyId, view: normalizedView });
  }, [dynastyId, view, navigate, location.search]);

  function setTabAndUrl(nextTab) {
    setTab(nextTab);
    const params = new URLSearchParams(location.search);
    params.set("tab", nextTab);
    navigate({ pathname: "/postseason", search: `?${params.toString()}` }, { replace: false });
  }

  useEffect(() => {
    let alive = true;
    (async () => {
      const map = await loadPostseasonLogoMap();
      if (!alive) return;
      setPostseasonLogoMap(map);
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      const map = await loadConferenceLogoMap();
      if (!alive) return;
      setConfLogoMap(map);
    })();
    return () => {
      alive = false;
    };
  }, []);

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
      const allGames = await db.games.where({ dynastyId }).toArray();
      if (!alive) return;
      const years = Array.from(new Set(allGames.map((g) => g.seasonYear))).sort((a, b) => b - a);
      setAvailableSeasons(years);
      setSeasonsLoaded(true);
      if (seasonYear === "All") return;
      const picked = pickSeasonFromList({ currentSeason: seasonYear, availableSeasons: years });
      if (picked != null) setSeasonYear(picked);
    })();
    return () => {
      alive = false;
    };
  }, [dynastyId]);

  useEffect(() => {
    if (seasonYear !== "" && seasonYear !== "All") {
      writeSeasonFilter(seasonYear);
    }
  }, [seasonYear]);

  useEffect(() => {
    setBowlFilter("");
  }, [tab]);

useEffect(() => {
  setConfFilter("");
}, [tab]);

  useEffect(() => {
    if (dynastyId == null || seasonYear === "") {
      setRows([]);
      setPendingChampionships([]);
      setPlayoffCols({
        "CFP - Round 1": [],
        "CFP - Quarterfinals": [],
        "CFP - Semifinals": [],
        "National Championship": [],
      });
      setLoadingRows(false);
      return;
    }

    let alive = true;
    setLoadingRows(true);

    (async () => {
      try {
        const isAllSeasons = seasonYear === "All";
        const year = Number(seasonYear);
        const [gamesRaw, teamSeasonRows, teamLogoRows, overrideRows, bowlRows, coachRows] = await Promise.all([
          isAllSeasons
            ? db.games.where({ dynastyId }).toArray()
            : db.games.where("[dynastyId+seasonYear]").equals([dynastyId, year]).toArray(),
          isAllSeasons
            ? db.teamSeasons.where({ dynastyId }).toArray()
            : db.teamSeasons.where("[dynastyId+seasonYear]").equals([dynastyId, year]).toArray(),
          loadTeamLogos(dynastyId),
          db.logoOverrides.where({ dynastyId }).toArray(),
          isAllSeasons
            ? db.bowlGames.where({ dynastyId }).toArray()
            : db.bowlGames.where("[dynastyId+seasonYear]").equals([dynastyId, year]).toArray(),
          isAllSeasons
            ? db.coaches.where({ dynastyId }).toArray()
            : db.coaches.where("[dynastyId+seasonYear]").equals([dynastyId, year]).toArray(),
        ]);

        if (!alive) return;

      const nameByKey = new Map(
        teamSeasonRows.map((t) => [`${t.seasonYear}|${t.tgid}`, `${t.tdna} ${t.tmna}`.trim()])
      );
      const confByKey = new Map(
        teamSeasonRows.map((t) => [`${t.seasonYear}|${t.tgid}`, String(t.cgid ?? "")])
      );
      const baseLogoByTgid = new Map(teamLogoRows.map((r) => [r.tgid, r.url]));
      const overrideByTgid = new Map(overrideRows.map((r) => [r.tgid, r.url]));
      const logoFor = (tgid) =>
        overrideByTgid.get(tgid) || baseLogoByTgid.get(tgid) || FALLBACK_LOGO;

      const coachNameByKey = new Map(
        coachRows.map((c) => {
          const name = `${String(c.firstName ?? "").trim()} ${String(c.lastName ?? "").trim()}`.trim();
          return [`${c.seasonYear}|${c.tgid}`, name || "-"];
        })
      );
      const coachNameFor = (season, tgid) =>
        coachNameByKey.get(`${season}|${tgid}`) || "-";

      const games = identifyBowlGames(gamesRaw, bowlRows);

      const postseasonLogoFor = createPostseasonLogoResolver(postseasonLogoMap);

      const runningBySeason = new Map();
      const gamesBySeason = new Map();
      for (const g of games) {
        const seasonKey = String(g.seasonYear);
        if (!gamesBySeason.has(seasonKey)) gamesBySeason.set(seasonKey, []);
        gamesBySeason.get(seasonKey).push(g);
      }
      for (const [seasonKey, seasonGames] of gamesBySeason.entries()) {
        const confByTgid = new Map(
          teamSeasonRows
            .filter((t) => String(t.seasonYear) === seasonKey)
            .map((t) => [String(t.tgid), String(t.cgid ?? "")])
        );
        runningBySeason.set(seasonKey, buildRunningRecords({ games: seasonGames, confByTgid }));
      }

      const pendingChampionshipNames = [];
      const postseasonGames = games
        .filter((g) => g.bowlName)
        .map((g) => {
          const bowlNameRaw = g.bowlName;
          const bowlName = /^nat championship$/i.test(bowlNameRaw)
            ? "National Championship"
            : bowlNameRaw;
          const bowlLogoUrl = bowlName ? postseasonLogoFor(bowlName) : "";

          const hasScore = g.homeScore != null && g.awayScore != null;
          const isConfChampGame =
            /championship$/i.test(String(bowlName ?? "")) && !/national championship$/i.test(String(bowlName ?? ""));
          const homeIdRaw = String(g.homeTgid ?? "").trim();
          const awayIdRaw = String(g.awayTgid ?? "").trim();
          const matchupResolved = homeIdRaw && awayIdRaw && homeIdRaw !== "511" && awayIdRaw !== "511";

          // Conference championship matchups are frequently placeholder (TGID 511) until the game is set.
          // Hide those games until the matchup is known (or a score exists).
          if (isConfChampGame && !matchupResolved && !hasScore) {
            pendingChampionshipNames.push(bowlName);
            return null;
          }

          const homeName = homeIdRaw === "511"
            ? "TBD"
            : nameByKey.get(`${g.seasonYear}|${g.homeTgid}`) || `TGID ${g.homeTgid}`;
          const awayName = awayIdRaw === "511"
            ? "TBD"
            : nameByKey.get(`${g.seasonYear}|${g.awayTgid}`) || `TGID ${g.awayTgid}`;
          const homeWins = hasScore && Number(g.homeScore) > Number(g.awayScore);
          const awayWins = hasScore && Number(g.awayScore) > Number(g.homeScore);
          const winner = homeWins ? "home" : awayWins ? "away" : null;

          const homeId = String(g.homeTgid);
          const awayId = String(g.awayTgid);
          const homeKey = `${g.seasonYear}|${homeId}`;
          const awayKey = `${g.seasonYear}|${awayId}`;
          const homeConfId = confByKey.get(homeKey);
          const awayConfId = confByKey.get(awayKey);
          const homeConfName = getConferenceName(homeConfId);
          const awayConfName = getConferenceName(awayConfId);
          const runningForSeason = runningBySeason.get(String(g.seasonYear));
          const homeRec =
            runningForSeason?.getRecordAtWeek(homeId, g.week) || { w: 0, l: 0, t: 0, cw: 0, cl: 0, ct: 0 };
          const awayRec =
            runningForSeason?.getRecordAtWeek(awayId, g.week) || { w: 0, l: 0, t: 0, cw: 0, cl: 0, ct: 0 };
          const homeRecordText = formatRecord(homeRec);
          const awayRecordText = formatRecord(awayRec);

          const leftIsHome = homeWins || (!homeWins && !awayWins);
          const leftTgid = leftIsHome ? g.homeTgid : g.awayTgid;
          const rightTgid = leftIsHome ? g.awayTgid : g.homeTgid;
          const leftName = leftIsHome ? homeName : awayName;
          const rightName = leftIsHome ? awayName : homeName;
          const leftLogo = leftIsHome
            ? (homeIdRaw === "511" ? "" : logoFor(g.homeTgid))
            : (awayIdRaw === "511" ? "" : logoFor(g.awayTgid));
          const rightLogo = leftIsHome
            ? (awayIdRaw === "511" ? "" : logoFor(g.awayTgid))
            : (homeIdRaw === "511" ? "" : logoFor(g.homeTgid));
          const leftScore = leftIsHome ? g.homeScore : g.awayScore;
          const rightScore = leftIsHome ? g.awayScore : g.homeScore;
          const leftRecord = leftIsHome ? homeRecordText : awayRecordText;
          const rightRecord = leftIsHome ? awayRecordText : homeRecordText;
          const leftConfRecord = leftIsHome
            ? formatRecord({ w: homeRec.cw, l: homeRec.cl, t: homeRec.ct })
            : formatRecord({ w: awayRec.cw, l: awayRec.cl, t: awayRec.ct });
          const rightConfRecord = leftIsHome
            ? formatRecord({ w: awayRec.cw, l: awayRec.cl, t: awayRec.ct })
            : formatRecord({ w: homeRec.cw, l: homeRec.cl, t: homeRec.ct });

          return {
            seasonYear: g.seasonYear,
            week: g.week,
            homeTgid: g.homeTgid,
            awayTgid: g.awayTgid,
            homeName,
            awayName,
            homeLogo: homeIdRaw === "511" ? "" : logoFor(g.homeTgid),
            awayLogo: awayIdRaw === "511" ? "" : logoFor(g.awayTgid),
            homeScore: g.homeScore,
            awayScore: g.awayScore,
            winner,
            homeRecord: homeRecordText,
            awayRecord: awayRecordText,
            leftRecord: g.isExhibition ? "" : leftRecord,
            rightRecord: g.isExhibition ? "" : rightRecord,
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
            result: hasScore ? `${leftScore} - ${rightScore}` : "—",
            leftCoachName: g.isExhibition ? "" : coachNameFor(g.seasonYear, leftTgid),
            leftConfRecord,
            rightConfRecord,
            bowlName,
            bowlLogoUrl,
            isExhibition: g.isExhibition,
          };
        })
        .filter(Boolean)
        .sort((a, b) => {
          if (a.seasonYear !== b.seasonYear) return b.seasonYear - a.seasonYear;
          if (a.week !== b.week) return a.week - b.week;
          return String(a.homeTgid).localeCompare(String(b.homeTgid));
        });

      const grouped = {
        "CFP - Round 1": [],
        "CFP - Quarterfinals": [],
        "CFP - Semifinals": [],
        "National Championship": [],
      };
      for (const g of postseasonGames) {
        const round = playoffRoundForGame(g);
        if (round) grouped[round].push(g);
      }
      for (const key of Object.keys(grouped)) grouped[key].sort((a, b) => a.week - b.week);

      setRows(postseasonGames);
      setPendingChampionships(pendingChampionshipNames);
      setPlayoffCols(grouped);
      } finally {
        if (alive) setLoadingRows(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [dynastyId, seasonYear, postseasonLogoMap]);

  const hasSeasons = availableSeasons.length > 0;
  const seasonOptions = useMemo(() => {
    if (tab === "bracket") return availableSeasons.map(String);
    return ["All", ...availableSeasons.map(String)];
  }, [availableSeasons, tab]);
  const isConfChamp = (name) =>
    /championship$/i.test(String(name ?? "")) && !/national championship$/i.test(String(name ?? ""));
  const normalizeBowlLabel = (name) => String(name ?? "").replace(/^cfp\s*-\s*/i, "").trim();
  const roundOrder = ["CFP - Round 1", "CFP - Quarterfinals", "CFP - Semifinals", "National Championship"];
  const roundRank = new Map(roundOrder.map((r, i) => [r, i]));
  const baseFilteredRows = useMemo(() => {
    const byName = (a, b) => String(a.bowlName).localeCompare(String(b.bowlName));
    if (tab === "confChamp") {
      return rows.filter((r) => isConfChamp(r.bowlName)).slice().sort(byName);
    }
    const nonConf = rows.filter((r) => !isConfChamp(r.bowlName));
    const playoff = nonConf.filter((r) => playoffRoundForGame(r));
    const nonPlayoff = nonConf.filter((r) => !playoffRoundForGame(r)).slice().sort(byName);
    const playoffSorted = playoff
      .slice()
      .sort((a, b) => {
        const ra = roundRank.get(playoffRoundForGame(a)) ?? 999;
        const rb = roundRank.get(playoffRoundForGame(b)) ?? 999;
        if (ra !== rb) return ra - rb;
        return String(a.bowlName).localeCompare(String(b.bowlName));
      });
    return [...nonPlayoff, ...playoffSorted];
  }, [rows, tab, roundRank]);
  const bowlOptions = useMemo(() => {
    if (tab !== "bowls") return [];
    const options = Array.from(
      new Set(
        baseFilteredRows
          .map((r) => r.bowlName)
          .filter((name) => name && !/cfp\s*-\s*round\s*1/i.test(String(name)))
      )
    ).sort((a, b) => normalizeBowlLabel(a).localeCompare(normalizeBowlLabel(b)));
    const natIndex = options.findIndex((name) => /national championship/i.test(String(name)));
    if (natIndex > 0) {
      const [nat] = options.splice(natIndex, 1);
      options.unshift(nat);
    }
    return options;
  }, [baseFilteredRows, tab]);

  if (dynastyId === undefined) {
    return <PageHeader category="Schedule" context={seasonContext} title="Postseason" />;
  }

  if (dynastyId === null) {
    return (
      <div>
        <PageHeader category="Schedule" context={seasonContext} title="Postseason" />
        <p className="kicker">No dynasty loaded. Select a dynasty from the sidebar.</p>
      </div>
    );
  }

  return (
    <div>
      <PageHeader category="Schedule" context={seasonContext} title="Postseason" />
      <div className="playerStatsCategoryRow">
        <button
          className={`toggleBtn playerStatsCategoryBtn${tab === "confChamp" ? " active" : ""}`}
          onClick={() => setTabAndUrl("confChamp")}
        >
          Conference Championships
        </button>
        <button
          className={`toggleBtn playerStatsCategoryBtn${tab === "bowls" ? " active" : ""}`}
          onClick={() => setTabAndUrl("bowls")}
        >
          Bowl Results
        </button>
        <button
          className={`toggleBtn playerStatsCategoryBtn${tab === "bracket" ? " active" : ""}`}
          onClick={() => setTabAndUrl("bracket")}
        >
          CFP Bracket
        </button>
      </div>
      <div className="playerStatsControlRow flexRowWrap">
        <div className="playerStatsFilters flexRowWrap">
          <select
            value={seasonYear}
            onChange={(e) => {
              const next = e.target.value;
              setSeasonYear(next);
              setBowlFilter("");
              setConfFilter("");
              if (next !== "All") {
                writeSeasonFilter(next);
              }
            }}
            disabled={!hasSeasons}
            aria-label="Season"
          >
            {!seasonsLoaded ? (
              <option value="">Loading seasons...</option>
            ) : !hasSeasons ? (
              <option value="">No seasons uploaded</option>
            ) : (
              seasonOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))
            )}
          </select>
          {tab === "bowls" ? (
            <select
              value={bowlFilter}
              onChange={(e) => {
                const next = e.target.value;
                if (next !== "All" && seasonYear !== "All") {
                  setSeasonYear("All");
                }
                if (next !== "All") {
                  setView("table");
                }
                setBowlFilter(next);
              }}
              disabled={!bowlOptions.length}
              aria-label="Bowl"
            >
              <option value="" disabled style={{ display: "none" }}>
                Bowl
              </option>
              <option value="All">All</option>
              {bowlOptions.map((name) => (
                <option key={name} value={name}>
                  {normalizeBowlLabel(name)}
                </option>
              ))}
            </select>
          ) : null}
          {tab === "bowls" && (!bowlFilter || bowlFilter === "All") ? (
            <>
              <span className="playerStatsControlDivider" aria-hidden="true" />
              <div className="playerStatsViewToggle">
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
              </div>
            </>
          ) : null}
          {tab === "confChamp" ? (
            <>
              <select
                value={confFilter}
                onChange={(e) => {
                  const next = e.target.value;
                  if (next !== "All" && seasonYear !== "All") {
                    setSeasonYear("All");
                  }
                  if (next === "All") {
                    const latest = availableSeasons[0];
                    if (latest != null) setSeasonYear(String(latest));
                  }
                  if (next !== "All") {
                    setView("table");
                  }
                  setConfFilter(next);
                }}
                disabled={!confOptions.length}
                aria-label="Conference"
              >
                <option value="" disabled style={{ display: "none" }}>
                  Conference
                </option>
                <option value="All">All</option>
                {confOptions.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
              {!confFilter || confFilter === "All" ? (
                <>
                  <span className="playerStatsControlDivider" aria-hidden="true" />
                  <div className="playerStatsViewToggle">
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
                  </div>
                </>
              ) : null}
            </>
          ) : null}
        </div>
      </div>

      {!seasonsLoaded || loadingRows ? (
        <p className="kicker">Loading...</p>
      ) : !hasSeasons ? (
        <p className="kicker">No seasons imported yet for this dynasty.</p>
      ) : tab === "bracket" ? (
        seasonYear === "All" ? (
          <p className="kicker">Select a season to view the CFP bracket.</p>
        ) : !Object.values(playoffCols).some((round) => round.length) ? (
          <p className="kicker">No CFP matchups are available in this season’s archive.</p>
        ) : (
        <>
          <PlayoffBracket playoffCols={playoffCols} />
          <div className="bracketTableWrap">
            {[
              { key: "CFP - Round 1", label: "Round 1" },
              { key: "CFP - Quarterfinals", label: "Round 2" },
              { key: "CFP - Semifinals", label: "Round 3" },
              { key: "National Championship", label: "National Championship" },
            ].map((round) => {
              const list = playoffCols[round.key] || [];
              if (list.length === 0) return null;
              return (
                <div key={round.key} className="bracketTableGroup">
                  <h3 className="bracketRoundTitle">{round.label}</h3>
                  {renderBowlFilteredTable(list, {
                    showWinningCoach: round.key === "National Championship",
                    winnerLabel: round.key === "National Championship" ? "Champion" : "Winner",
                    normalizeBowlLabel: (name) => String(name ?? "").replace(/^cfp\s*-\s*/i, "").trim(),
                  })}
                </div>
              );
            })}
          </div>
        </>
        )
      ) : (() => {
        let filtered = baseFilteredRows.slice();

        const forcedTable =
          (tab === "confChamp" && confFilter && confFilter !== "All") ||
          (tab === "bowls" && bowlFilter && bowlFilter !== "All");
        const effectiveView = forcedTable ? "table" : view;

        if (tab === "bowls") {
          if (bowlFilter && bowlFilter !== "All") {
            filtered = filtered.filter((r) => r.bowlName === bowlFilter);
          }

          const bowlHeaderLogo = filtered.find((r) => r.bowlLogoUrl)?.bowlLogoUrl || "";
          const bowlHeaderName = normalizeBowlLabel(bowlFilter) || bowlFilter;
          const showWinningCoach = /national championship/i.test(bowlFilter);

          return (
            <>
              {filtered.length === 0 ? (
                <p className="kicker">{bowlFilter && bowlFilter !== "All"
                  ? "No matchups for this bowl are available in the selected archive."
                  : "No bowl matchups are available in the selected archive."}</p>
              ) : bowlFilter && bowlFilter !== "All" ? (
                <>
                  <div className="bowlFilterHeader">
                    {bowlHeaderLogo ? (
                      <img
                        className="bowlFilterLogo"
                        src={bowlHeaderLogo}
                        alt=""
                        loading="lazy"
                        referrerPolicy="no-referrer"
                      />
                    ) : null}
                  </div>
                  {renderBowlFilteredTable(filtered, { showWinningCoach })}
                </>
              ) : effectiveView === "table" ? (
                renderBowlFilteredTable(filtered, { showWinningCoach: false, groupBySeason: seasonYear === "All" })
              ) : (
                renderMatchupCards(filtered, seasonYear)
              )}
            </>
          );
        }

        if (tab === "confChamp") {
          const isAllConfs = !confFilter || confFilter === "All";
          if (!isAllConfs) {
            filtered = filtered.filter((r) => {
              return confNameForConfChamp(r.bowlName) === confFilter;
            });
          }

          const confHeaderLogo = isAllConfs ? "" : (filtered[0]?.bowlLogoUrl || "");
          const confHeaderName = isAllConfs
            ? ""
            : String(filtered[0]?.bowlName ?? confFilter)
                .replace(/^cfp\s*-\s*/i, "")
                .trim();

          return (
            <>
              {filtered.length === 0 ? (
                <p className="kicker">{pendingChampionships.some((name) => isAllConfs || confNameForConfChamp(name) === confFilter)
                  ? "Conference championship matchups have not been set in the archived schedule."
                  : "No conference championship matchups are available in the selected archive."}</p>
              ) : !isAllConfs ? (
                <>
                  <div className="bowlFilterHeader">
                    {confHeaderLogo ? (
                      <img
                        className="bowlFilterLogo"
                        src={confHeaderLogo}
                        alt=""
                        loading="lazy"
                        referrerPolicy="no-referrer"
                      />
                    ) : null}
                    {confHeaderName ? (
                      <h2 style={{ marginTop: 6, marginBottom: 0, textAlign: "center" }}>
                        {confHeaderName}
                      </h2>
                    ) : null}
                  </div>
                  {renderBowlFilteredTable(filtered, {
                    showWinningCoach: false,
                    showConfRecord: true,
                    showSeasonColumn: !isAllConfs,
                    showGameColumn: isAllConfs,
                    groupBySeason: isAllConfs && seasonYear === "All",
                    sortBy: "game",
                  })}
                </>
              ) : effectiveView === "table" ? (
                renderBowlFilteredTable(filtered, {
                  showWinningCoach: false,
                  showConfRecord: true,
                  showSeasonColumn: !isAllConfs,
                  showGameColumn: isAllConfs,
                  groupBySeason: isAllConfs && seasonYear === "All",
                  sortBy: "game",
                })
              ) : (
                renderMatchupCards(filtered, seasonYear)
              )}
            </>
          );
        }

        if (filtered.length === 0) {
          return <p className="kicker">No postseason matchups are available in the selected archive.</p>;
        }

        return renderMatchupCards(filtered, seasonYear);
      })()}
    </div>
  );
}

