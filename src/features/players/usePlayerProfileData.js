import { useEffect, useState } from "react";
import { db, getActiveDynastyId } from "../../database/db";
import { isSeniorBowlPlayerId, isSeniorBowlTeam } from "../../domain/games/gameResults";
import { mergeRecruitingCaliber } from "../../domain/players/recruitingCaliber";
import { getCompletedChampionshipSeasons } from "../../services/dynastyGames";
import { loadHometownLookup } from "../../services/hometownService";
import { loadAwardLogoMap, loadConferenceLogoMap, loadTeamLogos } from "../../services/logoService";
import { playerProfileSeasonQuery } from "./playerProfileSeasonQuery";
import { resolveProfileRecruitingCaliber } from "../../services/playerRecruitingCaliber";

export default function usePlayerProfileData(playerUid, dynastyIdOverride) {
  const [dynastyId, setDynastyId] = useState(dynastyIdOverride ?? null);
  const [playerRows, setPlayerRows] = useState([]);
  const [currentSeasonYear, setCurrentSeasonYear] = useState(null);
  const [completedSeasons, setCompletedSeasons] = useState(new Set());
  const [identity, setIdentity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [teamBySeasonTgid, setTeamBySeasonTgid] = useState(new Map());
  const [logoByTgid, setLogoByTgid] = useState(new Map());
  const [overrideByTgid, setOverrideByTgid] = useState(new Map());
  const [hometownLookup, setHometownLookup] = useState(null);
  const [awardLogoMap, setAwardLogoMap] = useState(new Map());
  const [confLogoMap, setConfLogoMap] = useState(new Map());
  const [allAmericanRows, setAllAmericanRows] = useState([]);
  const [awardRows, setAwardRows] = useState([]);

  useEffect(() => {
    if (dynastyIdOverride) {
      setDynastyId(dynastyIdOverride);
      return undefined;
    }
    (async () => {
      const id = await getActiveDynastyId();
      setDynastyId(id);
    })();
  }, [dynastyIdOverride]);

  useEffect(() => {
    let alive = true;

    (async () => {
      const lookup = await loadHometownLookup();
      if (!alive) return;
      setHometownLookup(lookup);
    })();

    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;

    (async () => {
      const map = await loadAwardLogoMap();
      if (!alive) return;
      setAwardLogoMap(map);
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
    let alive = true;
    let latestUpdate = 0;
    let initialCaliber;
    let hasPresented = false;

    if (!dynastyId || !playerUid) {
      setPlayerRows([]);
      setCurrentSeasonYear(null);
      setCompletedSeasons(new Set());
      setIdentity(null);
      setLoading(true);
      setHasLoaded(false);
      return undefined;
    }

    setLoading(true);
    const subscription = playerProfileSeasonQuery(db, dynastyId, playerUid).subscribe({
      next: async ({ currentSeasonYear: dynastySeasonYear, seasonRows, identity: identityRow }) => {
        const update = ++latestUpdate;
        const seasonStats = seasonRows.filter((row) => !isSeniorBowlTeam(row.tgid));
        try {
          // Resolve older profiles before the first header paints. A repair can
          // notify liveQuery again, so share the same work until first paint.
          if (!hasPresented && identityRow && seasonRows.length) {
            initialCaliber ??= resolveProfileRecruitingCaliber(dynastyId, identityRow, seasonRows)
              .catch(() => null);
          }
          const [completed, resolvedIdentity] = await Promise.all([
            getCompletedChampionshipSeasons(dynastyId, seasonStats.map((row) => Number(row.seasonYear))),
            hasPresented ? null : initialCaliber,
          ]);
          if (!alive || update !== latestUpdate) return;

          seasonStats.sort((a, b) => Number(a.seasonYear) - Number(b.seasonYear));
          setPlayerRows(seasonStats);
          setCurrentSeasonYear(dynastySeasonYear);
          setCompletedSeasons(completed);
          // Preserve any newer identity details from the live query.
          setIdentity(identityRow ? mergeRecruitingCaliber(identityRow, resolvedIdentity) : null);
          hasPresented = true;
          initialCaliber = null;
          setHasLoaded(true);
          setLoading(false);
        } catch {
          if (alive && update === latestUpdate) setLoading(false);
        }
      },
      error: () => {
        if (!alive) return;
        setPlayerRows([]);
        setCurrentSeasonYear(null);
        setCompletedSeasons(new Set());
        setIdentity(null);
        setLoading(false);
      },
    });

    return () => {
      alive = false;
      subscription.unsubscribe();
    };
  }, [dynastyId, playerUid]);

  useEffect(() => {
    let alive = true;

    (async () => {
      if (!dynastyId || !playerUid) {
        setAllAmericanRows([]);
        return;
      }

      // v21+ stores All-Americans in playerAllAmericans2 (compound key); fall back for older DBs.
      const rowsSafe = db.playerAllAmericans2
        ? await db.playerAllAmericans2.where({ dynastyId, playerUid }).toArray()
        : await db.playerAllAmericans.where({ dynastyId, playerUid }).toArray();
      if (!alive) return;
      const honors = rowsSafe.filter((row) => !isSeniorBowlPlayerId(row.pgid));
      honors.sort((a, b) => Number(a.seasonYear) - Number(b.seasonYear));
      setAllAmericanRows(honors);
    })();

    return () => {
      alive = false;
    };
  }, [dynastyId, playerUid]);

  useEffect(() => {
    let alive = true;

    (async () => {
      if (!dynastyId || !playerUid) {
        setAwardRows([]);
        return;
      }

      const rows = await db.playerAwards.where({ dynastyId, playerUid }).toArray();
      if (!alive) return;
      const awards = rows.filter((row) => !isSeniorBowlPlayerId(row.pgid));
      awards.sort((a, b) => Number(a.seasonYear) - Number(b.seasonYear));
      setAwardRows(awards);
    })();

    return () => {
      alive = false;
    };
  }, [dynastyId, playerUid]);

  useEffect(() => {
    let alive = true;

    (async () => {
      if (!dynastyId) {
        setTeamBySeasonTgid(new Map());
        setLogoByTgid(new Map());
        setOverrideByTgid(new Map());
        return;
      }

      const [teams, logos, overrides] = await Promise.all([
        db.teamSeasons.where({ dynastyId }).toArray(),
        loadTeamLogos(dynastyId),
        db.logoOverrides.where({ dynastyId }).toArray(),
      ]);

      if (!alive) return;

      const teamMap = new Map();
      for (const t of teams) {
        const tgid = String(t.tgid ?? "");
        if (!tgid) continue;
        teamMap.set(`${t.seasonYear}|${tgid}`, t);
      }
      setTeamBySeasonTgid(teamMap);
      setLogoByTgid(new Map(logos.map((r) => [String(r.tgid), r.url])));
      setOverrideByTgid(new Map(overrides.map((r) => [String(r.tgid), r.url])));
    })();

    return () => {
      alive = false;
    };
  }, [dynastyId]);

  return {
    dynastyId, currentSeasonYear, playerRows, completedSeasons, identity, loading, hasLoaded,
    teamBySeasonTgid, logoByTgid, overrideByTgid, hometownLookup,
    awardLogoMap, confLogoMap, allAmericanRows, awardRows,
  };
}
