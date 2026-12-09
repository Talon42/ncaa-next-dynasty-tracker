import { TEAM_LOGO_FALLBACK as FALLBACK_LOGO } from "../../components/football/teamLogoFallback";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { db } from "../../database/db";
import { isSeniorBowlTeam } from "../../domain/games/gameResults";
import { archetypeLabelFromPposAndPten } from "../../domain/players/archetype";
import { formatHeight, formatWeight } from "../../domain/players/playerMeasurements";
import { formatHometownLabel } from "../../services/hometownService";
import { getConferenceName } from "../../domain/games/conferences";
import { normalizeConfKey, loadTeamLogo } from "../../services/logoService";
import { pickTeamAccentColor, pickTeamPrimaryColor } from "../../services/teamColorService";
import { PLAYER_IDS_PER_TEAM } from "../../domain/players/playerRosterIds";
import HeaderLogo from "../../components/football/HeaderLogo";
import { ONE_DECIMAL_KEYS, POSITION_LABELS, STAT_DEFS, classLabel, derivedValue, getPlayerStatsPageDefs, positionLabel, rowHasStatsForTab } from "../../domain/players/playerStatsUtils";
import PlayerHonors from "./PlayerHonors";
import { orderPlayerTrophyBadges } from "./playerTrophyOrder";
import PlayerRatings, { clampRating99, hexToRgba } from "./PlayerRatings";
import { valueForStat } from "./playerProfileStats";
import { computePlayerCareerTotals } from "./playerCareerStats";
import PlayerSeasonStatsTable from "./PlayerSeasonStatsTable";
import usePlayerProfileData from "./usePlayerProfileData";

const OFFENSE_TABS = ["Passing", "Rushing", "Receiving", "Offensive Line"];
const SPECIAL_TEAMS_KEYS = ["Returns", "Kicking", "Punting"];
const TAB_GROUPS = [...OFFENSE_TABS, "Defense", ...SPECIAL_TEAMS_KEYS];
const CATEGORY_TABS = ["Offense", "Defense", "Special Teams"];
const SPECIAL_TEAMS_TABS = [
  { key: "Returns", label: "Returning" },
  { key: "Kicking", label: "Kicking" },
  { key: "Punting", label: "Punting" },
];
const CAPTAIN_LOGO = `${import.meta.env.BASE_URL}logos/captain.png`;
const PRIDE_STICKER_LOGO = `${import.meta.env.BASE_URL}logos/pride_sticker.png`;
const ALL_AMERICAN_LOGO =
  "https://github.com/Talon42/ncaa-next-26/blob/main/textures/SLUS-21214/replacements/general/dynasty-mode/d6ce085a9cf265a1-7d77d8b3187e07c4-00005553.png?raw=true";
const AWARD_LABEL_RE = /\s+(Award|Trophy)\s*$/i;
// PLAYERSEASON P0/P1 buckets removed; priority classes are no longer used.

const POSITION_CODE_BY_LABEL = new Map(
  POSITION_LABELS.map((label, idx) => [label, idx]).filter(([label]) => label)
);

function meanPositionCodes(positionCode) {
  const label = positionLabel(positionCode);

  const groupLabels =
    label === "LT" || label === "RT"
      ? ["LT", "RT"]
      : label === "LG" || label === "RG"
        ? ["LG", "RG"]
        : label === "LE" || label === "RE" || label === "LDE" || label === "RDE"
          ? ["LE", "RE"]
          : label === "LOLB" || label === "ROLB"
            ? ["LOLB", "ROLB"]
            : label
              ? [label]
              : [];

  const codes = groupLabels
    .map((l) => POSITION_CODE_BY_LABEL.get(l))
    .filter((v) => Number.isFinite(v));

  if (codes.length) return codes;

  const n = Number(positionCode);
  return Number.isFinite(n) ? [n] : [];
}

function sumOrZero(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function awardShortLabel(name) {
  const trimmed = String(name ?? "").trim();
  if (!trimmed) return "";
  const short = trimmed.replace(AWARD_LABEL_RE, "");
  return short || trimmed;
}

// PLAYERSEASON P0/P1 buckets removed — priority class helper deleted.

function defaultTabForPosition(value) {
  const pos = positionLabel(value);
  if (pos === "QB") return "Passing";
  if (pos === "HB" || pos === "FB") return "Rushing";
  if (pos === "WR" || pos === "TE") return "Receiving";
  if (pos === "LT" || pos === "LG" || pos === "C" || pos === "RG" || pos === "RT") return "Offensive Line";
  if (pos === "K") return "Kicking";
  if (pos === "P") return "Punting";
  return "Defense";
}

function isOffensiveLinePos(value) {
  const n = Number(value);
  if (n === 5 || n === 6 || n === 7 || n === 8 || n === 9) return true;
  const pos = positionLabel(value);
  return pos === "LT" || pos === "LG" || pos === "C" || pos === "RG" || pos === "RT";
}

function categoryForTab(value) {
  if (OFFENSE_TABS.includes(value)) return "Offense";
  if (value === "Defense") return "Defense";
  if (SPECIAL_TEAMS_KEYS.includes(value) || value === "Special Teams") return "Special Teams";
  return "Special Teams";
}

function firstAvailableTab(tabKeys) {
  return tabKeys[0] || null;
}

function defaultTabForCategory(category, currentTab, availableOffenseTabs, availableSpecialTeamsTabs) {
  if (category === "Defense") return "Defense";
  if (category === "Special Teams") {
    if (SPECIAL_TEAMS_KEYS.includes(currentTab)) return currentTab;
    return firstAvailableTab(availableSpecialTeamsTabs) || "Returns";
  }
  if (OFFENSE_TABS.includes(currentTab)) return currentTab;
  return firstAvailableTab(availableOffenseTabs) || "Passing";
}

function seasonGpFromRow(row) {
  const values = [row.gpOff, row.gpDef, row.gpSpec, row.gpOl]
    .filter((value) => value != null)
    .map(Number)
    .filter(Number.isFinite);
  return values.length ? Math.max(0, ...values) : Math.max(0, sumOrZero(row.gp));
}

function formatPrideStickers(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.max(0, Math.round(n));
}

export default function Player({ playerUid: playerUidOverride, dynastyId: dynastyIdOverride, headerCloseButton } = {}) {
  const { playerUid: routePlayerUid } = useParams();
  const playerUid = playerUidOverride ?? routePlayerUid;
  const embeddedProfile = Boolean(playerUidOverride && dynastyIdOverride);
  const location = useLocation();
  const {
    dynastyId, currentSeasonYear, playerRows, completedSeasons, identity, loading, hasLoaded,
    teamBySeasonTgid, logoByTgid, overrideByTgid, hometownLookup,
    awardLogoMap, confLogoMap, allAmericanRows, awardRows,
  } = usePlayerProfileData(playerUid, dynastyIdOverride);
  const [tab, setTab] = useState("Passing");
  const [tabInitialized, setTabInitialized] = useState(false);
  const [teamLogoUrl, setTeamLogoUrl] = useState(null);
  const [teamName, setTeamName] = useState("");
  const [teamAccentHex, setTeamAccentHex] = useState(null);
  const [teamPrimaryHex, setTeamPrimaryHex] = useState(null);
  const [ratingsSeasonYear, setRatingsSeasonYear] = useState(null);
  const [showRatingProg, setShowRatingProg] = useState(false);
  const [posRatingMeans, setPosRatingMeans] = useState(null);
  const [leadersBySeason, setLeadersBySeason] = useState(new Map());

  const careerTotals = useMemo(() => computePlayerCareerTotals(playerRows), [playerRows]);

  const defsByGroup = useMemo(() => {
    const map = new Map();
    for (const def of STAT_DEFS) {
      const list = map.get(def.group) || [];
      list.push(def);
      map.set(def.group, list);
    }
    return map;
  }, []);

  const latestRow = useMemo(() => {
    if (!playerRows.length) return null;
    return playerRows.reduce((acc, row) => {
      if (!acc) return row;
      return Number(row.seasonYear) > Number(acc.seasonYear) ? row : acc;
    }, null);
  }, [playerRows]);

  const availableRatingSeasons = useMemo(() => {
    const years = new Set();
    for (const r of playerRows) {
      const y = Number(r?.seasonYear);
      if (Number.isFinite(y)) years.add(y);
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [playerRows]);

  const availableRatingSeasonsAsc = useMemo(
    () => availableRatingSeasons.slice().sort((a, b) => a - b),
    [availableRatingSeasons],
  );

  useEffect(() => {
    if (!availableRatingSeasons.length) return;

    if (ratingsSeasonYear != null && availableRatingSeasons.includes(Number(ratingsSeasonYear))) {
      return;
    }

    const fromState = Number(location?.state?.seasonYear);
    if (Number.isFinite(fromState) && availableRatingSeasons.includes(fromState)) {
      setRatingsSeasonYear(fromState);
      return;
    }

    setRatingsSeasonYear(availableRatingSeasons[0]);
  }, [availableRatingSeasons, location?.state, ratingsSeasonYear]);

  const ratingsRow = useMemo(() => {
    if (!playerRows.length) return null;
    const target = ratingsSeasonYear != null ? Number(ratingsSeasonYear) : Number(latestRow?.seasonYear);
    if (!Number.isFinite(target)) return latestRow;
    return playerRows.find((r) => Number(r?.seasonYear) === target) || latestRow;
  }, [latestRow, playerRows, ratingsSeasonYear]);


  const prevRatingsRow = useMemo(() => {
    if (!playerRows.length || !availableRatingSeasonsAsc.length) return null;
    const currentYear = Number(ratingsRow?.seasonYear);
    if (!Number.isFinite(currentYear)) return null;
    const idx = availableRatingSeasonsAsc.indexOf(currentYear);
    if (idx <= 0) return null;
    const prevYear = availableRatingSeasonsAsc[idx - 1];
    return playerRows.find((r) => Number(r?.seasonYear) === prevYear) || null;
  }, [availableRatingSeasonsAsc, playerRows, ratingsRow?.seasonYear]);

  useEffect(() => {
    let alive = true;

    (async () => {
      if (!dynastyId || !latestRow?.tgid) {
        setTeamLogoUrl(null);
        setTeamName("");
        return;
      }

      const tgid = String(latestRow.tgid).trim();
      if (!tgid) {
        setTeamLogoUrl(null);
        setTeamName("");
        return;
      }

      const [logoRow, overrideRow, teamRows] = await Promise.all([
        loadTeamLogo(dynastyId, tgid),
        db.logoOverrides.get([dynastyId, tgid]),
        db.teamSeasons.where({ dynastyId, tgid }).toArray(),
      ]);

      if (!alive) return;

      const latestTeam = teamRows.reduce((acc, row) => {
        if (!acc) return row;
        return Number(row.seasonYear) > Number(acc.seasonYear) ? row : acc;
      }, null);
      const name = latestTeam
        ? `${String(latestTeam.tdna ?? "").trim()} ${String(latestTeam.tmna ?? "").trim()}`.trim()
        : `TGID ${tgid}`;

      setTeamLogoUrl(overrideRow?.url || logoRow?.url || null);
      setTeamName(name);
    })();

    return () => {
      alive = false;
    };
  }, [dynastyId, latestRow]);

  useEffect(() => {
    let alive = true;
    setTeamPrimaryHex(null);

    (async () => {
      if (!teamName) {
        setTeamAccentHex(null);
        setTeamPrimaryHex(null);
        return;
      }

      const [hex, primaryHex] = await Promise.all([
        pickTeamAccentColor(teamName),
        pickTeamPrimaryColor(teamName),
      ]);
      if (!alive) return;
      setTeamAccentHex(hex);
      setTeamPrimaryHex(primaryHex);
    })();

    return () => {
      alive = false;
    };
  }, [teamName]);

  useEffect(() => {
    let alive = true;

    (async () => {
      const seasonYear = ratingsRow?.seasonYear ?? null;
      const position = ratingsRow?.position ?? null;

      if (!dynastyId || seasonYear == null || position == null) {
        setPosRatingMeans(null);
        return;
      }

      const posCodes = meanPositionCodes(position);
      if (!posCodes.length) {
        setPosRatingMeans(null);
        return;
      }

      const rows =
        posCodes.length === 1
          ? await db.playerSeasonStats
              .where("[dynastyId+seasonYear+position]")
              .equals([dynastyId, seasonYear, posCodes[0]])
              .toArray()
          : await db.playerSeasonStats
              .where("[dynastyId+seasonYear+position]")
              .anyOf(posCodes.map((code) => [dynastyId, seasonYear, code]))
              .toArray();

      if (!alive) return;

      const keys = [
        "pspd",
        "pstr",
        "pawr",
        "pagi",
        "pacc",
        "pcth",
        "pcar",
        "pjmp",
        "pbtk",
        "ptak",
        "pthp",
        "ptha",
        "ppbk",
        "prbk",
        "pkpr",
        "pkac",
        "psta",
      ];

      const sums = Object.fromEntries(keys.map((k) => [k, 0]));
      const counts = Object.fromEntries(keys.map((k) => [k, 0]));

      for (const r of rows) {
        for (const k of keys) {
          const v = Number(r?.[k]);
          if (!Number.isFinite(v)) continue;
          sums[k] += v;
          counts[k] += 1;
        }
      }

      const means = {};
      for (const k of keys) {
        const c = counts[k];
        means[k] = c > 0 ? sums[k] / c : null;
      }

      setPosRatingMeans(means);
    })();

    return () => {
      alive = false;
    };
  }, [dynastyId, ratingsRow?.seasonYear, ratingsRow?.position]);

  const tabAvailability = useMemo(() => {
    const result = new Map(TAB_GROUPS.map((key) => [key, false]));
    if (!playerRows.length) return result;
    for (const tabKey of TAB_GROUPS) {
      const defs = getPlayerStatsPageDefs(tabKey);
      if (!defs.length) continue;
      for (const row of playerRows) {
        if (rowHasStatsForTab(row, defs, tabKey)) {
          result.set(tabKey, true);
          break;
        }
      }
    }

    // OL players should always see the OL tab, even if there are no counting stats for a season.
    if (isOffensiveLinePos(latestRow?.position)) {
      result.set("Offensive Line", true);
    } else if (![...result.values()].some(Boolean)) {
      result.set(defaultTabForPosition(latestRow?.position), true);
    }
    return result;
  }, [playerRows, latestRow?.position]);

  const availableTabs = useMemo(
    () => (isOffensiveLinePos(latestRow?.position) ? ["Offensive Line"] : TAB_GROUPS.filter((key) => tabAvailability.get(key))),
    [tabAvailability, latestRow?.position],
  );
  const availableOffenseTabs = useMemo(
    () => (isOffensiveLinePos(latestRow?.position) ? ["Offensive Line"] : OFFENSE_TABS.filter((key) => tabAvailability.get(key))),
    [tabAvailability, latestRow?.position],
  );
  const availableSpecialTeamsTabs = useMemo(
    () => SPECIAL_TEAMS_KEYS.filter((key) => tabAvailability.get(key)),
    [tabAvailability],
  );
  const availableCategories = useMemo(() => {
    const hasDefense = tabAvailability.get("Defense");
    return CATEGORY_TABS.filter((key) => {
      if (key === "Offense") return availableOffenseTabs.length > 0;
      if (key === "Defense") return hasDefense;
      if (key === "Special Teams") return availableSpecialTeamsTabs.length > 0;
      return false;
    });
  }, [availableOffenseTabs, availableSpecialTeamsTabs, tabAvailability]);
  const category = useMemo(() => categoryForTab(tab), [tab]);

  useEffect(() => {
    if (!latestRow) return;
    if (isOffensiveLinePos(latestRow.position)) {
      setTab("Offensive Line");
      if (!tabInitialized) setTabInitialized(true);
      return;
    }
    const preferred = defaultTabForPosition(latestRow.position);
    if (!tabInitialized) {
      if (availableTabs.includes(preferred)) {
        setTab(preferred);
      } else if (availableTabs.length) {
        setTab(availableTabs[0]);
      }
      setTabInitialized(true);
      return;
    }
    if (!availableTabs.includes(tab) && availableTabs.length) {
      setTab(availableTabs[0]);
    }
  }, [availableTabs, latestRow, tab, tabInitialized]);

  const seasonsLabel = useMemo(() => {
    if (!playerRows.length) return "";
    const years = playerRows
      .map((r) => Number(r.seasonYear))
      .filter((n) => Number.isFinite(n))
      .sort((a, b) => a - b);
    if (!years.length) return "";
    if (years.length === 1) return String(years[0]);
    return `${years[0]}-${years[years.length - 1]}`;
  }, [playerRows]);

  const displayName = useMemo(() => {
    const first = String(identity?.firstName ?? latestRow?.firstName ?? "").trim();
    const last = String(identity?.lastName ?? latestRow?.lastName ?? "").trim();
    const full = `${first} ${last}`.trim();
    return full || "Player";
  }, [identity, latestRow]);

  const hometownLabel = useMemo(
    () => formatHometownLabel(identity?.hometown, hometownLookup),
    [identity, hometownLookup],
  );
  const archetypeLabel = useMemo(
    () => archetypeLabelFromPposAndPten(latestRow?.position, latestRow?.pten),
    [latestRow?.position, latestRow?.pten],
  );
  const heightLabel = useMemo(
    () => formatHeight(identity?.height ?? latestRow?.height),
    [identity?.height, latestRow?.height],
  );
  const weightLabel = useMemo(
    () => formatWeight(identity?.weight ?? latestRow?.weight),
    [identity?.weight, latestRow?.weight],
  );
  const captainBadges = useMemo(() => {
    if (!playerRows.length || !teamBySeasonTgid.size) return [];
    const out = [];
    const seen = new Set();

    for (const row of playerRows) {
      const tgid = row?.tgid != null ? String(row.tgid) : "";
      const pgid = Number(row?.pgid);
      const seasonYear = row?.seasonYear;
      if (!tgid || !Number.isFinite(pgid) || seasonYear == null) continue;
      const teamRow = teamBySeasonTgid.get(`${seasonYear}|${tgid}`) || null;
      if (!teamRow) continue;
      const tgidNum = Number(tgid);
      if (!Number.isFinite(tgidNum)) continue;
      const offset = pgid - tgidNum * PLAYER_IDS_PER_TEAM;
      if (!Number.isFinite(offset)) continue;

      const isOcap =
        Number.isFinite(teamRow?.ocap) && offset === Number(teamRow.ocap);
      const isDcap =
        Number.isFinite(teamRow?.dcap) && offset === Number(teamRow.dcap);
      if (!isOcap && !isDcap) continue;

      const type = isOcap && isDcap ? "Captain" : isOcap ? "Offensive Captain" : "Defensive Captain";
      const teamLabel = `${String(teamRow.tdna ?? "").trim()} ${String(teamRow.tmna ?? "").trim()}`.trim();
      const title = `${seasonYear}${teamLabel ? ` - ${teamLabel}` : ""} - ${type}`;
      const key = `${seasonYear}|${type}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ key, title, seasonYear: Number(seasonYear) || 0, logoUrl: CAPTAIN_LOGO, type: "captain" });
    }

    out.sort((a, b) => Number(String(a.key).split("|")[0]) - Number(String(b.key).split("|")[0]));
    return out;
  }, [playerRows, teamBySeasonTgid]);
  const prideStickerBadges = useMemo(() => {
    if (!playerRows.length) return [];
    const out = [];
    const seen = new Set();

    for (const row of playerRows) {
      const seasonYear = Number(row?.seasonYear);
      const prideStickers = formatPrideStickers(row?.prideStickers);
      if (!Number.isFinite(seasonYear) || prideStickers == null) continue;

      const key = `${seasonYear}|prideSticker`;
      if (seen.has(key)) continue;
      seen.add(key);

      out.push({
        key,
        title: `${seasonYear} - Team Pride Stickers`,
        seasonYear,
        logoUrl: PRIDE_STICKER_LOGO,
        quantity: prideStickers,
        type: "prideSticker",
      });
    }

    out.sort((a, b) => Number(String(a.key).split("|")[0]) - Number(String(b.key).split("|")[0]));
    return out;
  }, [currentSeasonYear, playerRows]);
  const allAmericanBadges = useMemo(() => {
    if (!allAmericanRows.length) return [];
    const seen = new Set();
    const labelForType = (value) => {
      const t = Number(value);
      if (t === 0) return "1st Team All-American";
      if (t === 1) return "2nd Team All-American";
      if (t === 2) return "Freshman All-American";
      return "All-American";
    };

    return allAmericanRows
      .map((row) => {
        const seasonYear = Number(row.seasonYear) || 0;
        const typeLabel = labelForType(row.ttyp);
        const confId = String(row.cgid ?? "").trim();
        const isNationalAllAmerican = confId === "15";
        const confName = !isNationalAllAmerican && confId ? getConferenceName(confId) : "";
        const fullLabel = confName ? `${confName} ${typeLabel}` : typeLabel;
        const logoUrl = (() => {
          if (!confName) return ALL_AMERICAN_LOGO;
          const byId = confLogoMap.get(normalizeConfKey(confId));
          if (byId) return byId;
          const byName = confLogoMap.get(normalizeConfKey(confName));
          return byName || ALL_AMERICAN_LOGO;
        })();
        const key = `${seasonYear}|aapl|${confId || "na"}|${row.ttyp ?? "na"}|${row.pgid ?? "na"}`;
        if (seen.has(key)) return null;
        seen.add(key);
        return {
          key,
          title: `${seasonYear} - ${fullLabel}`,
          seasonYear,
          logoUrl,
          groupKey: `${confId}|${row.ttyp ?? "na"}`,
          type: isNationalAllAmerican ? "nationalAllAmerican" : "conferenceHonor",
        };
      })
      .filter(Boolean);
  }, [allAmericanRows, confLogoMap]);
  const awardBadges = useMemo(() => {
    if (!awardRows.length) return [];
    const seen = new Set();

    return awardRows
      .map((row) => {
        const seasonYear = Number(row.seasonYear) || 0;
        const awardName = String(row.awardName ?? "").trim();
        if (!awardName) return null;
        const logoUrl = awardLogoMap.get(awardName.toLowerCase()) || null;
        const key = `${seasonYear}|award|${row.awardKey ?? "na"}|${row.pgid ?? "na"}`;
        if (seen.has(key)) return null;
        seen.add(key);
        return {
          key,
          title: `${seasonYear} - ${awardName}`,
          seasonYear,
          logoUrl,
          label: awardShortLabel(awardName),
          isHeisman: awardName.toLowerCase().includes("heisman"),
          groupKey: String(row.awardKey ?? awardName.toLowerCase()),
          type: awardName.toLowerCase().includes("heisman") ? "heisman" : "award",
        };
      })
      .filter(Boolean);
  }, [awardLogoMap, awardRows]);
  const trophyBadges = useMemo(() => {
    return orderPlayerTrophyBadges([
      ...captainBadges,
      ...prideStickerBadges,
      ...allAmericanBadges,
      ...awardBadges,
    ]);
  }, [allAmericanBadges, awardBadges, captainBadges, prideStickerBadges]);

  const activeDefs = useMemo(() => {
    return getPlayerStatsPageDefs(tab);
  }, [tab]);
  useEffect(() => {
    let alive = true;

    (async () => {
      if (!dynastyId || !playerRows.length || !activeDefs.length) {
        if (alive) setLeadersBySeason(new Map());
        return;
      }

      const seasons = Array.from(
        new Set(
          playerRows
            .map((row) => Number(row.seasonYear))
            .filter((year) => Number.isFinite(year))
        )
      );
      if (!seasons.length) {
        if (alive) setLeadersBySeason(new Map());
        return;
      }

      const next = new Map();
      await Promise.all(
        seasons.map(async (year) => {
          const rows = await db.playerSeasonStats
            .where("[dynastyId+seasonYear]")
            .equals([dynastyId, year])
            .toArray();
          const maxByKey = new Map(activeDefs.map((def) => [def.key, null]));
          for (const row of rows) {
            if (isSeniorBowlTeam(row.tgid)) continue;
            for (const def of activeDefs) {
              const value = valueForStat(row, def.key, tab);
              if (!Number.isFinite(value)) continue;
              const current = maxByKey.get(def.key);
              maxByKey.set(def.key, current == null ? value : Math.max(current, value));
            }
          }
          next.set(String(year), maxByKey);
        })
      );

      if (alive) setLeadersBySeason(next);
    })();

    return () => {
      alive = false;
    };
  }, [activeDefs, dynastyId, playerRows, tab]);
  const seasonRowsForTab = useMemo(() => {
    if (!activeDefs.length) return [];
    const groups = Array.from(defsByGroup.keys());
    return playerRows.map((row) => {
      const hasAnyStats = groups.some((group) => {
        const defs = defsByGroup.get(group) || [];
        return defs.length ? rowHasStatsForTab(row, defs, group) : false;
      });
      const seasonGp = seasonGpFromRow(row);
      return {
        row,
        hasStats: rowHasStatsForTab(row, activeDefs, tab),
        seasonGp,
        showSeasonNote: !hasAnyStats && seasonGp === 0 && completedSeasons.has(Number(row.seasonYear)),
      };
    });
  }, [activeDefs, completedSeasons, defsByGroup, playerRows, tab]);

  const careerGp = useMemo(
    () => playerRows.reduce((total, row) => total + seasonGpFromRow(row), 0),
    [playerRows]
  );
  const careerAwaitingFirstGame = careerGp === 0 && playerRows.some((row) => !completedSeasons.has(Number(row.seasonYear)));

  const teamTotals = useMemo(() => {
    const totalsByTeam = new Map();
    const seasonMeta = new Map();

    for (const row of playerRows) {
      const tgid = row.tgid != null ? String(row.tgid) : "";
      if (!tgid) continue;
      const entry = totalsByTeam.get(tgid) || { rows: [] };
      entry.rows.push(row);
      totalsByTeam.set(tgid, entry);

      const meta = seasonMeta.get(tgid) || { firstSeason: Number(row.seasonYear) || 0, lastSeason: 0 };
      const seasonValue = Number(row.seasonYear) || 0;
      meta.firstSeason = meta.firstSeason ? Math.min(meta.firstSeason, seasonValue) : seasonValue;
      meta.lastSeason = Math.max(meta.lastSeason, seasonValue);
      seasonMeta.set(tgid, meta);
    }

    const result = [];
    for (const [tgid, entry] of totalsByTeam.entries()) {
      const totals = computePlayerCareerTotals(entry.rows);
      const gpTotal = entry.rows.reduce((total, row) => total + seasonGpFromRow(row), 0);
      const meta = seasonMeta.get(tgid) || { firstSeason: 0, lastSeason: 0 };
      result.push({ tgid, totals, gpTotal, firstSeason: meta.firstSeason, lastSeason: meta.lastSeason });
    }

    result.sort((a, b) => a.firstSeason - b.firstSeason);
    return result;
  }, [playerRows]);

  const teamTotalsForTab = useMemo(() => {
    if (!activeDefs.length) return [];
    return teamTotals.filter((team) => {
      const gpTotal = team.gpTotal;
      return activeDefs.some((def) => {
        const value = ONE_DECIMAL_KEYS.has(def.key)
          ? derivedValue(team.totals, def.key, gpTotal)
          : team.totals[def.key];
        return Number.isFinite(value) && value !== 0;
      });
    });
  }, [activeDefs, teamTotals]);
  const hasMultipleStatTeams = teamTotals.filter((team) =>
    team.gpTotal > 0 || STAT_DEFS.some((def) => {
      const value = Number(team.totals[def.key]);
      return Number.isFinite(value) && value !== 0;
    }),
  ).length > 1;

  const ovr = clampRating99(ratingsRow?.povr);
  const prideStickers = formatPrideStickers(latestRow?.prideStickers);
  const badgeStyle = {
    width: 74,
    height: 74,
    borderRadius: 999,
    border: "1px solid var(--border)",
    background: "transparent",
    boxShadow: teamAccentHex
      ? [
          `0 0 0 2px ${hexToRgba(teamAccentHex, 0.9)}`,
          `0 0 18px ${hexToRgba(teamAccentHex, 0.35)}`,
          "0 2px 10px rgba(0,0,0,0.25)",
        ].join(", ")
      : "0 2px 10px rgba(0,0,0,0.25)",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  };
  const overallRatingBadge = (
    <div
      className="playerProfileRatingBadge"
      title={ovr == null ? "OVR" : `OVR ${ovr}`}
      aria-label={ovr == null ? "Overall rating" : `Overall rating ${ovr} out of 99`}
      style={badgeStyle}
    >
      <div style={{ fontSize: 26, fontWeight: 900, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>
        {ovr == null ? "-" : ovr}
      </div>
      <div className="kicker" style={{ margin: 0, opacity: 0.9, lineHeight: 1 }}>OVR</div>
    </div>
  );
  const overallRatingDisplay = (
    <div
      className="playerProfileOverallRating"
      title={ovr == null ? "Overall rating" : `Overall rating ${ovr}`}
      aria-label={ovr == null ? "Overall rating" : `Overall rating ${ovr} out of 99`}
    >
      <div className="playerProfileOverallValue">{ovr == null ? "-" : ovr}</div>
      <div className="playerProfileOverallLabel">OVR</div>
    </div>
  );
  const prideStickerBadge = (
    <div
      className="playerProfilePrideBadge"
      title={prideStickers == null ? "Pride Stickers" : `Pride Stickers x${prideStickers}`}
      aria-label={prideStickers == null ? "Pride Stickers" : `Pride Stickers x${prideStickers}`}
      style={{ ...badgeStyle, position: "relative", overflow: "visible" }}
    >
      <img src={PRIDE_STICKER_LOGO} alt="" aria-hidden="true"
        style={{ width: 58, height: 58, objectFit: "contain", display: "block" }} />
      <div style={{
        position: "absolute", top: -4, right: -4, minWidth: 28, height: 24, padding: "0 7px",
        borderRadius: 999, border: "1px solid var(--border)", background: "var(--panel-elevated)",
        boxShadow: "0 2px 8px rgba(0,0,0,0.35)", display: "flex", alignItems: "center",
        justifyContent: "center", fontSize: 13, fontWeight: 900, lineHeight: 1,
        fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap",
      }}>
        {prideStickers == null ? "-" : `x${prideStickers}`}
      </div>
    </div>
  );
  const playerBadges = <div className="playerProfileBadges">{overallRatingBadge}{prideStickerBadge}</div>;

  if (loading || !dynastyId || !playerUid || !hasLoaded) {
    return <div className="muted">Loading...</div>;
  }

  if (!playerRows.length) {
    return <div className="muted">No player stats found.</div>;
  }

  return (
    <div className={embeddedProfile ? undefined : "playerProfileRegular"} style={{ width: "100%", maxWidth: "100%" }}>
      {embeddedProfile ? (
        <>
          <div className="headerLogoWrap">
            <HeaderLogo src={teamLogoUrl || FALLBACK_LOGO} fallbackSrc={FALLBACK_LOGO} alt={teamName || "Team"} />
          </div>
          <h2 style={{ marginTop: 6, marginBottom: 18, display: "flex", justifyContent: "center", alignItems: "baseline", gap: 10 }}>
            {latestRow?.jersey != null ? <span>#{latestRow.jersey}</span> : null}<span>{displayName}</span>
          </h2>
          <div style={{ display: "flex", justifyContent: "center", gap: 14, marginTop: -6, marginBottom: 16 }}>{playerBadges}</div>
        </>
      ) : (
        <div
          className={`playerProfileIdentityHeader${headerCloseButton ? " playerProfileIdentityHeaderWithClose" : ""}`}
          style={teamPrimaryHex ? {
            "--player-profile-primary-color": teamPrimaryHex,
            "--player-profile-stripe-color": teamPrimaryHex,
          } : undefined}
        >
          <div className="playerProfileIdentityWatermark" aria-hidden="true">
            <img src={teamLogoUrl || FALLBACK_LOGO} alt="" loading="lazy" referrerPolicy="no-referrer" />
          </div>
          <div className="playerProfileIdentityLogo">
            <HeaderLogo src={teamLogoUrl || FALLBACK_LOGO} fallbackSrc={FALLBACK_LOGO} alt={teamName || "Team"} size={112} />
          </div>
          <div className="playerProfileIdentityDetails">
            <p className="playerProfileSchoolContext">{teamName || "Player Profile"}</p>
            <h2 className="playerProfileName">{displayName}</h2>
            <div className="playerProfileIdentityMeta">
              {latestRow?.jersey != null ? <span>#{latestRow.jersey}</span> : null}
              {latestRow?.position != null ? <span>{positionLabel(latestRow.position)}</span> : null}
              {latestRow?.classYear != null ? <span>{classLabel(latestRow.classYear)}{Number(latestRow.redshirt) >= 1 ? " (RS)" : ""}</span> : null}
              {heightLabel ? <span>{heightLabel}</span> : null}
              {weightLabel ? <span>{weightLabel}</span> : null}
            </div>
            <div className="playerProfileIdentityMeta">
              {archetypeLabel ? <span>{archetypeLabel}</span> : null}
              {hometownLabel ? <span>{hometownLabel}</span> : null}
            </div>
          </div>
          <div className="playerProfileHeaderStatus">{overallRatingDisplay}</div>
          {headerCloseButton ? <div className="playerProfileHeaderClose">{headerCloseButton}</div> : null}
        </div>
      )}

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 18,
          alignItems: "stretch",
          marginBottom: 16,
        }}
      >
        <div
          style={{
            display: "flex",
            gap: embeddedProfile ? 18 : 10,
            flexWrap: "wrap",
            justifyContent: "center",
            alignItems: "stretch",
            width: "100%",
            maxWidth: embeddedProfile ? 1138 : "100%",
            marginLeft: "auto",
            marginRight: "auto",
          }}
        >
          {embeddedProfile ? <div className="card profileSection playerProfileSummary" style={{ marginBottom: 0, flex: "1 1 320px", maxWidth: 560 }}>
            <div
              style={{
                display: "flex",
                alignItems: "baseline",
                justifyContent: "space-between",
                marginBottom: 10,
              }}
            >
              <div className="kicker infoCardTitle profileSectionTitle">Player Summary</div>
            </div>
          <div className="profileSectionDivider" style={{ height: 1, background: "var(--border)", marginBottom: 12 }} />
          <div className="muted" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
              {latestRow?.position != null ? <span>{positionLabel(latestRow.position)}</span> : null}
              {latestRow?.classYear != null ? (
                <span>
                  {classLabel(latestRow.classYear)}
                  {Number(latestRow.redshirt) >= 1 ? " (RS)" : ""}
                </span>
              ) : null}
            </div>
            {hometownLabel ? (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
                <span>Hometown: {hometownLabel}</span>
              </div>
            ) : null}
          </div>
          </div> : null}

          <PlayerHonors embeddedProfile={embeddedProfile} trophyBadges={trophyBadges} />
        </div>

        <PlayerRatings
          embeddedProfile={embeddedProfile} ratingsSeasonYear={ratingsSeasonYear}
          setRatingsSeasonYear={setRatingsSeasonYear} availableRatingSeasons={availableRatingSeasons}
          showRatingProg={showRatingProg} setShowRatingProg={setShowRatingProg} ratingsRow={ratingsRow}
          prevRatingsRow={prevRatingsRow} posRatingMeans={posRatingMeans} teamAccentHex={teamAccentHex}
        />
      </div>

      {availableCategories.length ? (
        <div className="playerStatsCategoryRow">
          {availableCategories.map((group) => (
            <button
              key={group}
              type="button"
              className={`playerStatsCategoryBtn${category === group ? " active" : ""}`}
              onClick={() => {
                const nextTab = defaultTabForCategory(
                  group,
                  tab,
                  availableOffenseTabs,
                  availableSpecialTeamsTabs,
                );
                setTab(nextTab);
                setTabInitialized(true);
              }}
            >
              {group}
            </button>
          ))}
        </div>
      ) : null}

      {category === "Offense" ? (
        <div className="playerStatsControlRow flexRowWrap">
          <div className="playerStatsSubTabs">
            {availableOffenseTabs.map((group) => (
              <button
                key={group}
                type="button"
                className={`toggleBtn playerStatsSubTabBtn${tab === group ? " active" : ""}`}
                onClick={() => {
                  setTab(group);
                  setTabInitialized(true);
                }}
              >
                {group}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {category === "Special Teams" ? (
        <div className="playerStatsControlRow flexRowWrap">
          <div className="playerStatsSubTabs">
            {SPECIAL_TEAMS_TABS.filter((group) => availableSpecialTeamsTabs.includes(group.key)).map((group) => (
              <button
                key={group.key}
                type="button"
                className={`toggleBtn playerStatsSubTabBtn${tab === group.key ? " active" : ""}`}
                onClick={() => {
                  setTab(group.key);
                  setTabInitialized(true);
                }}
              >
                {group.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {activeDefs.length ? (
        <PlayerSeasonStatsTable
          embeddedProfile={embeddedProfile} activeDefs={activeDefs} seasonRowsForTab={seasonRowsForTab}
          teamBySeasonTgid={teamBySeasonTgid} overrideByTgid={overrideByTgid} logoByTgid={logoByTgid}
          tab={tab} leadersBySeason={leadersBySeason} hasMultipleStatTeams={hasMultipleStatTeams}
          teamTotalsForTab={teamTotalsForTab} careerGp={careerGp} careerTotals={careerTotals}
          careerAwaitingFirstGame={careerAwaitingFirstGame}
        />
      ) : (
        <div className="muted">No stats found for this category.</div>
      )}
    </div>
  );
}
