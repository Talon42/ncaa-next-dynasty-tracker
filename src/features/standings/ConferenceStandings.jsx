// src/features/standings/ConferenceStandings.jsx
import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { db, getActiveDynastyId } from "../../database/db";
import { getSeasonFromParamOrSaved, pickSeasonFromList, writeSeasonFilter } from "../../utils/seasonFilter";
import { getConferenceName } from "../../domain/games/conferences";
import { loadConferenceLogoMap, normalizeConfKey, loadTeamLogos } from "../../services/logoService";
import { isSeniorBowlTeam } from "../../domain/games/gameResults";
import { loadDynastyGames } from "../../services/dynastyGames";
import { computeStandingsForConf } from "./conferenceRecords";

const FALLBACK_TEAM_LOGO =
  "https://raw.githubusercontent.com/Talon42/ncaa-next-26/refs/heads/main/textures/SLUS-21214/replacements/general/conf-logos/a12c6273bb2704a5-9cc5a928efa767d0-00005993.png";

const FALLBACK_CONF_LOGO = FALLBACK_TEAM_LOGO;

/**
 * Reused visual pattern from Team.jsx (team logo + name in a row)
 */
function TeamCell({ name, logoUrl }) {
  const [src, setSrc] = useState(logoUrl || FALLBACK_TEAM_LOGO);

  useEffect(() => {
    setSrc(logoUrl || FALLBACK_TEAM_LOGO);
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
          if (src !== FALLBACK_TEAM_LOGO) setSrc(FALLBACK_TEAM_LOGO);
        }}
      />
      <span>{name}</span>
    </div>
  );
}

/**
 * Conference header row (logo + name)
 */
function ConfHeader({ name, logoUrl, size = 44, showName = true }) {
  const [src, setSrc] = useState(logoUrl || FALLBACK_CONF_LOGO);

  useEffect(() => {
    setSrc(logoUrl || FALLBACK_CONF_LOGO);
  }, [logoUrl]);

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, minHeight: size }}>
      <img
        src={src}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        style={{ width: size, height: size, objectFit: "contain", display: "inline-block" }}
        onError={() => {
          if (src !== FALLBACK_CONF_LOGO) setSrc(FALLBACK_CONF_LOGO);
        }}
      />
      {showName ? <span>{name}</span> : null}
    </div>
  );
}

export default function ConferenceStandings() {
  const location = useLocation();
  const navigate = useNavigate();

  const [dynastyId, setDynastyId] = useState(null);

  // Filters
  const [season, setSeason] = useState(""); // seasonYear as string
  const [cgid, setCgid] = useState("All"); // "All" or conference id as string

  // Data
  const [seasons, setSeasons] = useState([]); // [{key,label}]
  const [teamsById, setTeamsById] = useState(new Map()); // tgid -> {id,name,mascot,cgid}
  const [gamesForSeason, setGamesForSeason] = useState([]); // cached season games

  // Team logos (same tables used in Team.jsx)
  const [logoByTgid, setLogoByTgid] = useState(new Map());
  const [overrideByTgid, setOverrideByTgid] = useState(new Map());

  // Conference logos from /public/logos/conference_logos.csv
  const [confLogoByKey, setConfLogoByKey] = useState(new Map()); // key -> url

  // Standings
  const [standings, setStandings] = useState([]); // rows for single selected conf
  const [standingsByConf, setStandingsByConf] = useState(new Map()); // confId -> rows (for All)

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const conf = params.get("conf");
    const seasonParam = params.get("season");
    if (conf) setCgid(conf);
    const resolved = getSeasonFromParamOrSaved(seasonParam);
    if (resolved != null) setSeason(resolved);
  }, [location.search]);
  /* -------------------------------------------------- */
  /* Active dynasty                                     */
  /* -------------------------------------------------- */
  useEffect(() => {
    let alive = true;
    (async () => {
      const id = await getActiveDynastyId();
      if (!alive) return;
      setDynastyId(id || null);
    })();
    return () => {
      alive = false;
    };
  }, []);

  /* -------------------------------------------------- */
/* Load conference logos (static)                      */
/* -------------------------------------------------- */
useEffect(() => {
  let alive = true;

  (async () => {
    const map = await loadConferenceLogoMap();
    if (!alive) return;
    setConfLogoByKey(map);
  })();

  return () => {
    alive = false;
  };
}, []);


  const teamLogoFor = (id) =>
    overrideByTgid.get(String(id)) || logoByTgid.get(String(id)) || FALLBACK_TEAM_LOGO;

  const confLogoFor = (confId) => {
    const confName = getConferenceName(confId);
    return (
      confLogoByKey.get(normalizeConfKey(String(confId))) ||
      confLogoByKey.get(normalizeConfKey(confName)) ||
      FALLBACK_CONF_LOGO
    );
  };

  /* -------------------------------------------------- */
  /* Load seasons list                                  */
  /* -------------------------------------------------- */
  useEffect(() => {
    if (!dynastyId) return;
    let alive = true;

    (async () => {
      const rows = await db.teamSeasons.where("dynastyId").equals(dynastyId).toArray();

      const keys = new Map();
      for (const r of rows) {
        const k = String(r.seasonYear ?? "");
        if (k) keys.set(k, k);
      }

      const list = Array.from(keys.entries())
        .map(([key, label]) => ({ key, label }))
        .sort((a, b) => (a.key < b.key ? 1 : -1)); // descending

      if (!alive) return;
      setSeasons(list);

      if (list.length) {
        const seasonKeys = list.map((s) => s.key);
        const picked = pickSeasonFromList({ currentSeason: season, availableSeasons: seasonKeys });
        if (picked && picked !== season) setSeason(picked);
      }
    })();

    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dynastyId]);

  useEffect(() => {
    if (!dynastyId || !season) return;
    const params = new URLSearchParams(location.search);
    params.set("season", season);
    params.set("conf", cgid);
    writeSeasonFilter(season);
    navigate({ pathname: "/standings", search: `?${params.toString()}` }, { replace: true });
  }, [dynastyId, season, cgid, navigate, location.search]);

  /* -------------------------------------------------- */
  /* Load team snapshot for selected season              */
  /* -------------------------------------------------- */
  useEffect(() => {
    if (!dynastyId || !season) return;
    let alive = true;

    (async () => {
      const yearNum = Number(season);

      const rows = await db.teamSeasons
        .where("[dynastyId+seasonYear]")
        .equals([dynastyId, yearNum])
        .toArray();

      const map = new Map();
      for (const r of rows) {
        const id = String(r.tgid ?? "");
        if (!id || isSeniorBowlTeam(id)) continue;

        const name = String(r.tdna ?? "").trim();
        const mascot = String(r.tmna ?? "").trim();
        const conf = String(r.cgid ?? "").trim();

        map.set(id, { id, name, mascot, cgid: conf });
      }

      if (!alive) return;
      setTeamsById(map);

      if (!cgid) setCgid("All");
    })();

    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dynastyId, season]);

  /* -------------------------------------------------- */
  /* Load games for selected season (cached)             */
  /* -------------------------------------------------- */
  useEffect(() => {
    if (!dynastyId || !season) {
      setGamesForSeason([]);
      return;
    }

    let alive = true;

    (async () => {
      const yearNum = Number(season);
      const games = await loadDynastyGames(dynastyId, yearNum);
      if (!alive) return;
      setGamesForSeason(games);
    })();

    return () => {
      alive = false;
    };
  }, [dynastyId, season]);

  /* -------------------------------------------------- */
  /* Load team logos (same source as Team.jsx)           */
  /* -------------------------------------------------- */
  useEffect(() => {
    if (!dynastyId) {
      setLogoByTgid(new Map());
      setOverrideByTgid(new Map());
      return;
    }

    let alive = true;

    (async () => {
      const [teamLogoRows, overrideRows] = await Promise.all([
        loadTeamLogos(dynastyId),
        db.logoOverrides.where({ dynastyId }).toArray(),
      ]);

      if (!alive) return;

      setLogoByTgid(new Map(teamLogoRows.map((r) => [String(r.tgid), r.url])));
      setOverrideByTgid(new Map(overrideRows.map((r) => [String(r.tgid), r.url])));
    })();

    return () => {
      alive = false;
    };
  }, [dynastyId]);

  const availableConfs = useMemo(() => {
    const seen = new Set();
    for (const t of teamsById.values()) if (t.cgid) seen.add(String(t.cgid));
    return Array.from(seen).sort((a, b) => Number(a) - Number(b));
  }, [teamsById]);

  /* -------------------------------------------------- */
  /* Standings computation                              */
  /* -------------------------------------------------- */
  /* -------------------------------------------------- */
  /* Compute standings for selected conference OR All    */
  /* -------------------------------------------------- */
  useEffect(() => {
    if (!dynastyId || !season || !teamsById.size) {
      setStandings([]);
      setStandingsByConf(new Map());
      return;
    }

    if (!cgid) return;

    if (cgid !== "All") {
      setStandingsByConf(new Map());
      setStandings(computeStandingsForConf(cgid, { teamsById, gamesForSeason, teamLogoFor }));
      return;
    }

    const map = new Map();
    for (const confId of availableConfs) {
      map.set(confId, computeStandingsForConf(confId, { teamsById, gamesForSeason, teamLogoFor }));
    }
    setStandings([]);
    setStandingsByConf(map);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    dynastyId,
    season,
    cgid,
    teamsById,
    gamesForSeason,
    logoByTgid,
    overrideByTgid,
    availableConfs,
  ]);

  const hasSeasons = seasons.length > 0;

  const headerTitle = cgid === "All" ? "Conference Standings" : getConferenceName(cgid);
  const headerLogo = cgid === "All" ? null : confLogoFor(cgid);

  const Table = ({ rows, emptyText }) => (
    <div className="tableWrap">
      <table className="table">
        <thead>
          <tr>
            <th style={{ textAlign: "left" }}>TEAM</th>
            <th style={{ width: 110 }}>OVERALL</th>
            <th style={{ width: 110 }}>CONF</th>
            <th style={{ width: 90 }}>PF</th>
            <th style={{ width: 90 }}>PA</th>
            <th style={{ width: 90 }}>DIFF</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr className="tableEmptyRow">
              <td colSpan={6} className="kicker" style={{ padding: "12px" }}>
                {emptyText}
              </td>
            </tr>
          ) : (
            rows.map((r) => (
              <tr key={r.id}>
                <td data-label="TEAM">
                  <Link
                    to={`/team/${r.id}`}
                    style={{ color: "inherit", textDecoration: "none", display: "inline-block" }}
                    title="View team page"
                  >
                    <TeamCell name={r.name} logoUrl={r.logoUrl} />
                  </Link>
                </td>
                <td data-label="OVERALL">
                  {r.OverallW}-{r.OverallL}
                  {r.OverallT ? `-${r.OverallT}` : ""}
                </td>
                <td data-label="CONF">
                  {r.ConfW}-{r.ConfL}
                  {r.ConfT ? `-${r.ConfT}` : ""}
                </td>
                <td data-label="PF">{r.PF}</td>
                <td data-label="PA">{r.PA}</td>
                <td data-label="DIFF">{r.Diff}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );

  return (
    <div>
      <div className="hrow">
        <h2>{headerTitle}</h2>
        {cgid !== "All" ? (
          <ConfHeader name={headerTitle} logoUrl={headerLogo} size={44} showName={false} />
        ) : null}
      </div>
      <div className="playerStatsControlRow flexRowWrap">
        <div className="playerStatsFilters flexRowWrap">
          <select
            value={season}
            onChange={(e) => {
              const next = e.target.value;
              setSeason(next);
              writeSeasonFilter(next);
            }}
            disabled={!hasSeasons}
            aria-label="Season"
          >
            {!hasSeasons ? (
              <option value="">No seasons uploaded</option>
            ) : (
              seasons.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))
            )}
          </select>

          <select
            value={cgid}
            onChange={(e) => setCgid(e.target.value)}
            disabled={!teamsById.size}
            aria-label="Conference"
          >
            <option value="All">All</option>
            {availableConfs.map((id) => (
              <option key={id} value={id}>
                {getConferenceName(id)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {cgid === "All" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {availableConfs.map((confId) => {
            const rows = standingsByConf.get(confId) || [];
            const confName = getConferenceName(confId);
            const confLogo = confLogoFor(confId);

            return (
              <div key={confId} className="card" style={{ padding: 14 }}>
                <h3 style={{ marginTop: 0, marginBottom: 10 }}>
                  <ConfHeader name={confName} logoUrl={confLogo} size={44} />
                </h3>

                <Table rows={rows} emptyText="No conference games found for this season." />
              </div>
            );
          })}
        </div>
      ) : (
        <Table rows={standings} emptyText="No conference games found for this season/conference." />
      )}
    </div>
  );
}


