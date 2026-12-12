import { TEAM_LOGO_FALLBACK as FALLBACK_LOGO } from "../../components/football/teamLogoFallback";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import CardActionLink from "../../components/CardActionLink";
import ProfileLink from "../../components/football/ProfileLink";
import { db, getActiveDynastyId } from "../../database/db";
import { readSeasonFilter, writeSeasonFilter } from "../../utils/seasonFilter";
import { loadPostseasonLogoMap, loadTeamLogos } from "../../services/logoService";
import { hasSeasonGameResult, identifyBowlGames, isAssignedMatchup, isSeniorBowlTeam } from "../../domain/games/gameResults";
import SchoolSummary from "../../components/football/SchoolSummary";
import BrandedProfileHeader from "../../components/football/BrandedProfileHeader";
import { summarizeTeamRecord } from "../../domain/games/gameFinalRecords";
import { createPostseasonLogoResolver } from "../../domain/games/postseasonMeta";
import { TeamSeasonResults, TeamResultsTable } from "./TeamResults";

function normalizeTgid(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : String(v);
}

async function fetchTeamGamesAllSeasons(dynastyId, teamTgid) {
  const tgidKey = normalizeTgid(teamTgid);
  const tgidNum = Number(tgidKey);
  const keys = [tgidKey];
  if (Number.isFinite(tgidNum)) keys.push(tgidNum);

  const uniq = new Map();
  const addAll = (rows) => {
    for (const g of rows) {
      const k = `${g.seasonYear}|${g.week}|${g.homeTgid}|${g.awayTgid}`;
      if (!uniq.has(k)) uniq.set(k, g);
    }
  };

  // Fast path: use indexes (works when homeTgid/awayTgid are consistently typed)
  try {
    for (const k of keys) {
      const [home, away] = await Promise.all([
        db.games.where("[dynastyId+homeTgid]").equals([dynastyId, k]).toArray(),
        db.games.where("[dynastyId+awayTgid]").equals([dynastyId, k]).toArray(),
      ]);
      addAll(home);
      addAll(away);
    }

    const fast = Array.from(uniq.values());
    if (fast.length > 0) return fast;
  } catch {
    // If indexes don't exist yet (or schema mismatch), fall back to a scan below.
  }

  // Safe fallback: scan dynasty games then filter in-memory (slower, but prevents blank schedules)
  const all = await db.games.where({ dynastyId }).toArray();
  const match = all.filter(
    (g) => normalizeTgid(g.homeTgid) === tgidKey || normalizeTgid(g.awayTgid) === tgidKey
  );
  return match;
}

export default function Team({ inModal = false, currentSeasonYear } = {}) {
  const { tgid } = useParams();
  const location = useLocation();
  const teamTgid = isSeniorBowlTeam(tgid) ? "" : String(tgid ?? "");

  const [dynastyId, setDynastyId] = useState(null);

  const [availableSeasons, setAvailableSeasons] = useState([]);
  const [teamGamesAll, setTeamGamesAll] = useState([]);
  const modalSeason = Number.isInteger(Number(currentSeasonYear)) && Number(currentSeasonYear) > 0 ? String(Number(currentSeasonYear)) : "";
  const [seasonYear, setSeasonYear] = useState(inModal ? modalSeason : "All");

  const [teamName, setTeamName] = useState("");
  const [teamLogo, setTeamLogo] = useState(FALLBACK_LOGO);
  const [coachName, setCoachName] = useState("");
  const [coachId, setCoachId] = useState("");
  const [teamRank, setTeamRank] = useState(null);
  const [postseasonLogoMap, setPostseasonLogoMap] = useState(new Map());

  const [schoolDetails, setSchoolDetails] = useState(null);

  // When a specific season is selected
  const [rows, setRows] = useState([]);

  // When "All" seasons is selected
  const [seasonSections, setSeasonSections] = useState([]);

  // Season records (wins/losses/ties) for display in headers
  const [seasonRecordByYear, setSeasonRecordByYear] = useState(new Map());

  useEffect(() => {
    (async () => {
      const id = await getActiveDynastyId();
      setDynastyId(id);
    })();
  }, []);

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

  // Seasons where this team appears (based on games) — optimized: query just this team via indexes
useEffect(() => {
  if (!dynastyId || !teamTgid) {
    setAvailableSeasons([]);
    setSeasonYear(inModal ? modalSeason : "All");
    setTeamGamesAll([]);
    setSeasonRecordByYear(new Map());
    return;
  }

  let alive = true;

  (async () => {
    const [savedGames, bowlRows] = await Promise.all([
      fetchTeamGamesAllSeasons(dynastyId, teamTgid),
      db.bowlGames.where({ dynastyId }).toArray(),
    ]);
    if (!alive) return;
    const games = identifyBowlGames(savedGames, bowlRows);

    // Sort once for deterministic behavior (season desc, week asc)
    games.sort((a, b) => {
      const sy = Number(b.seasonYear) - Number(a.seasonYear);
      if (sy) return sy;
      return Number(a.week ?? 0) - Number(b.week ?? 0);
    });

    setTeamGamesAll(games);

    const years = Array.from(
      new Set(games.map((g) => Number(g.seasonYear)).filter((n) => Number.isFinite(n)))
    ).sort((a, b) => b - a);

    setAvailableSeasons(years);
    const params = new URLSearchParams(location.search);
    const paramSeasonRaw = params.get("season");
    const paramSeason = paramSeasonRaw ? Number(paramSeasonRaw) : null;
    if (inModal) {
      setSeasonYear(modalSeason || String(years[0] ?? ""));
    } else if (paramSeason != null && Number.isFinite(paramSeason) && years.includes(paramSeason)) {
      setSeasonYear(String(paramSeason));
      writeSeasonFilter(String(paramSeason));
    } else {
      const saved = readSeasonFilter();
      if (saved && years.includes(Number(saved))) {
        setSeasonYear(String(saved));
      } else {
        setSeasonYear("All"); // default to All
      }
    }

    // Precompute season records for headers
    const rec = new Map();
    for (const g of games) {
      const y = Number(g.seasonYear);
      if (!Number.isFinite(y)) continue;

      const hs = g.homeScore;
      const as = g.awayScore;
      if (!hasSeasonGameResult(g)) continue;

      const isHome = String(g.homeTgid) === String(teamTgid);
      const ptsFor = isHome ? Number(hs) : Number(as);
      const ptsAgainst = isHome ? Number(as) : Number(hs);

      const cur = rec.get(y) || { w: 0, l: 0, t: 0 };
      if (ptsFor > ptsAgainst) cur.w += 1;
      else if (ptsFor < ptsAgainst) cur.l += 1;
      else cur.t += 1;
      rec.set(y, cur);
    }
    setSeasonRecordByYear(rec);
  })();

  return () => {
    alive = false;
  };
  }, [dynastyId, teamTgid, location.search, inModal, modalSeason]);

  useEffect(() => {
    if (!inModal) writeSeasonFilter(seasonYear);
  }, [seasonYear, inModal]);

  // Load header + rows/sections (supports Season = All)
  useEffect(() => {
    if (!dynastyId || !teamTgid) {
      setRows([]);
      setSeasonSections([]);
      setTeamName("");
      setTeamLogo(FALLBACK_LOGO);
      setSchoolDetails(null);
      setTeamRank(null);
      setSeasonRecordByYear(new Map());
      return;
    }

    let active = true;
    (async () => {
      const latestYear = availableSeasons[0];
      const [teamSeasonsAll, teamLogoRows, overrideRows] = await Promise.all([
        db.teamSeasons.where({ dynastyId }).toArray(),
        loadTeamLogos(dynastyId),
        db.logoOverrides.where({ dynastyId }).toArray(),
      ]);

      const latestTeamYear = teamSeasonsAll.reduce((acc, t) => {
        if (String(t.tgid) !== teamTgid) return acc;
        const yr = Number(t.seasonYear);
        if (!Number.isFinite(yr)) return acc;
        return acc == null ? yr : Math.max(acc, yr);
      }, null);
      const headerYear = latestTeamYear != null ? latestTeamYear : latestYear;
      const coachYear = seasonYear === "All" ? headerYear : Number(seasonYear);
      const coachRows =
        coachYear != null
          ? await db.coaches.where("[dynastyId+seasonYear]").equals([dynastyId, coachYear]).toArray()
          : [];

      if (!active) return;
      const baseLogoByTgid = new Map(teamLogoRows.map((r) => [String(r.tgid), r.url]));
      const overrideByTgid = new Map(overrideRows.map((r) => [String(r.tgid), r.url]));

      const logoFor = (id) =>
        overrideByTgid.get(String(id)) || baseLogoByTgid.get(String(id)) || FALLBACK_LOGO;

      const postseasonLogoFor = createPostseasonLogoResolver(postseasonLogoMap);

      // Prefer the most recent season's name for the header (if available)
      const latestRows = teamSeasonsAll.filter((t) => t.seasonYear === headerYear);
      const latestTeamRow = latestRows.find((t) => String(t.tgid) === teamTgid);

      const latestNameMap = new Map(
        latestRows.map((t) => [String(t.tgid), `${t.tdna} ${t.tmna}`.trim()])
      );

      setTeamName(latestNameMap.get(teamTgid) || `TGID ${teamTgid}`);
      setTeamLogo(logoFor(teamTgid));
      const rankSeason =
        seasonYear === "All" ? headerYear : Number(seasonYear);
      const rankRow =
        teamSeasonsAll.find(
          (t) => String(t.tgid) === teamTgid && Number(t.seasonYear) === Number(rankSeason)
        ) || null;
      const rawRank = Number(rankRow?.tcrk ?? latestTeamRow?.tcrk);
      const rankValue = Number.isFinite(rawRank) && rawRank > 0 && rawRank <= 25 ? rawRank : null;
      setTeamRank(rankValue);
      const coachRow = coachRows.find((c) => String(c.tgid) === teamTgid);
      const coachDisplay =
        coachRow
          ? `${String(coachRow.firstName ?? "").trim()} ${String(coachRow.lastName ?? "").trim()}`.trim()
          : "";
      setCoachName(coachDisplay);
      setCoachId(coachRow ? String(coachRow.ccid ?? "") : "");

      const conferences = new Map(teamSeasonsAll
        .filter((team) => Number(team.seasonYear) === rankSeason)
        .map((team) => [String(team.tgid), String(team.cgid ?? "")]));
      const finals = teamGamesAll.filter((game) => Number(game.seasonYear) === rankSeason && hasSeasonGameResult(game));
      setSchoolDetails({
        teamId: teamTgid, selection: seasonYear, team: rankRow, schoolName: rankRow?.tdna || latestTeamRow?.tdna, coach: coachRow, year: rankSeason,
        record: summarizeTeamRecord(finals, teamTgid, conferences),
      });

      const computeRecordForSeason = (year) => {
        const teamGames = teamGamesAll
          .filter((g) => g.seasonYear === year)
          .filter((g) => String(g.homeTgid) === teamTgid || String(g.awayTgid) === teamTgid);

        let w = 0,
          l = 0,
          t = 0;
        for (const g of teamGames) {
          if (!hasSeasonGameResult(g)) continue;

          const isHome = String(g.homeTgid) === teamTgid;
          const teamScore = isHome ? g.homeScore : g.awayScore;
          const oppScore = isHome ? g.awayScore : g.homeScore;

          if (teamScore > oppScore) w += 1;
          else if (teamScore < oppScore) l += 1;
          else t += 1;
        }

        return { w, l, t };
      };

      const makeRowsForSeason = (year) => {
        const nameByTgid = new Map(
          teamSeasonsAll
            .filter((t) => t.seasonYear === year)
            .map((t) => [String(t.tgid), `${t.tdna} ${t.tmna}`.trim()])
        );

        const teamGames = teamGamesAll
          .filter((g) => g.seasonYear === year)
          .filter((g) => String(g.homeTgid) === teamTgid || String(g.awayTgid) === teamTgid);

        return teamGames
          .filter(isAssignedMatchup)
          .sort((a, b) => a.week - b.week)
          .map((g) => {
            const isHome = String(g.homeTgid) === teamTgid;
            const oppTgid = String(isHome ? g.awayTgid : g.homeTgid);
            const bowlNameRaw = g.bowlName;
            const bowlName = /^nat championship$/i.test(bowlNameRaw)
              ? "National Championship"
              : bowlNameRaw;
            const bowlLogoUrl = bowlName ? postseasonLogoFor(bowlName) : "";

            const hasScore = g.homeScore != null && g.awayScore != null;
            const teamScore = hasScore ? (isHome ? g.homeScore : g.awayScore) : null;
            const oppScore = hasScore ? (isHome ? g.awayScore : g.homeScore) : null;

            let outcome = "";
            if (hasScore && teamScore != null && oppScore != null) {
              if (teamScore > oppScore) outcome = "W";
              else if (teamScore < oppScore) outcome = "L";
              else outcome = "T";
            }

            return {
              week: g.week,
              isHome,
              oppTgid,
              oppName: nameByTgid.get(oppTgid) || `TGID ${oppTgid}`,
              oppLogo: logoFor(oppTgid),
              bowlName,
              bowlLogoUrl,
              outcome,
              game: { ...g, bowlLogoUrl, awayName: nameByTgid.get(String(g.awayTgid)), homeName: nameByTgid.get(String(g.homeTgid)) },
              // Always show the selected team's score first (not home/away order).
              result: hasScore && teamScore != null && oppScore != null ? `${teamScore} - ${oppScore}` : "—",
            };
          });
      };

      // Build record map for all available seasons (for headers)
      const recMap = new Map();
      for (const y of availableSeasons) {
        recMap.set(y, computeRecordForSeason(y));
      }
      setSeasonRecordByYear(recMap);

      if (seasonYear === "All") {
        setRows([]);
        setSeasonSections(
          availableSeasons.map((y) => ({
            seasonYear: y,
            rows: makeRowsForSeason(y),
          }))
        );
      } else {
        const year = Number(seasonYear);
        setSeasonSections([]);
        setRows(makeRowsForSeason(year));
      }
    })();
    return () => { active = false; };
  }, [dynastyId, teamTgid, seasonYear, availableSeasons, teamGamesAll, postseasonLogoMap]);

  const hasSeasons = inModal ? availableSeasons.includes(Number(seasonYear)) : availableSeasons.length > 0;
  const seasonOptions = useMemo(() => availableSeasons.map(String), [availableSeasons]);

  const recordTextForYear = (year) => {
    const rec = seasonRecordByYear.get(year);
    if (!rec) return "";
    const base = `${rec.w}-${rec.l}`;
    return rec.t > 0 ? `${base}-${rec.t}` : base;
  };

  const lastPostseasonWinFor = (rows) => {
    const wins = rows
      .filter((r) => r.bowlName && r.outcome === "W")
      .slice()
      .sort((a, b) => Number(a.week) - Number(b.week));
    return wins[wins.length - 1] || null;
  };

  if (!dynastyId) {
    return (
      <div>
        <h2>Team</h2>
        <p className="kicker">No dynasty loaded. Select a dynasty from the sidebar.</p>
      </div>
    );
  }

  if (!teamTgid) {
    return (
      <div>
        <h2>Team</h2>
        <p className="kicker">Invalid team TGID.</p>
      </div>
    );
  }

  const details = schoolDetails?.teamId === teamTgid && schoolDetails.selection === seasonYear ? schoolDetails : null;
  const record = details?.record;
  return (
    <div className="teamProfilePage">
      <BrandedProfileHeader
        variant="team"
        teamName={details?.team?.tdna || teamName}
        logoUrl={teamLogo}
        logoAlt={teamName}
        identity={<>
          <p className="brandedProfileSchoolContext">Team profile</p>
          <h2 className="brandedProfileName teamProfileName">
            <span>{teamName}</span>
            {teamRank != null && <span className="teamProfileRank" title="Coaches Poll rank">#{teamRank}</span>}
          </h2>
          {(coachName || record?.conference) && <div className="brandedProfileMeta">
            {coachName && <span>{coachId
              ? <ProfileLink to={`/coach/${coachId}`}>{coachName}</ProfileLink>
              : coachName}</span>}
            {record?.conference && <span>{record.conference}</span>}
          </div>}
        </>}
        status={Number.isInteger(details?.year) && record && <div className="teamProfileRecord">
          <span>{details.year} record</span>
          <strong>{record.overall}</strong>
          {record.conferenceRecord && <small>{record.conferenceRecord} {record.conference}</small>}
        </div>}
      >
        {details && <SchoolSummary team={details.team} coach={details.coach} schoolName={details.schoolName} />}
      </BrandedProfileHeader>

      <div className="teamProfileScheduleControls">
        <h3>Schedule / Results</h3>
        {inModal ? <CardActionLink to={`/team/${teamTgid}${seasonYear ? `?season=${seasonYear}` : ""}`} replace>Team Page</CardActionLink> : <select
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
            <>
              <option value="All">All</option>
              {seasonOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </>
          )}
        </select>}
      </div>

      {!hasSeasons ? (
        <p className="kicker">
          {inModal ? "No games are saved for the current season." : <>This team has no games yet. Use <b>Refresh Dynasty</b> to load your save.</>}
        </p>
      ) : seasonYear === "All" ? (
        <TeamSeasonResults
          seasonSections={seasonSections} lastPostseasonWinFor={lastPostseasonWinFor}
          recordTextForYear={recordTextForYear}
        />
      ) : (
        <TeamResultsTable rows={rows} />
      )}
    </div>
  );
}
