import Papa from "papaparse";
import { db } from "../database/db";
import { normalizeBowlName } from "../domain/games/postseasonMeta";
import { logoUrlForTeamName } from "./teamLogoName";
import byuLogoUrl from "../assets/team-logo-interiors/byu.png?url&no-inline";

const CSV_PATH = `${import.meta.env.BASE_URL}logos/ncaa_team_logos.csv`;
const CONF_CSV_PATH = `${import.meta.env.BASE_URL}logos/conference_logos.csv`;
const POSTSEASON_CSV_PATH = `${import.meta.env.BASE_URL}logos/postseason.csv`;
const AWARD_CSV_PATH = `${import.meta.env.BASE_URL}logos/award_logos.csv`;
const LOGO_INDEX_PATH = `${import.meta.env.BASE_URL}logos/index.json`;
const CSV_HASH_KEY = "logosCsvHashV2";
const NCAA_BYU_LOGO_URL = "https://www.ncaa.com/sites/default/files/images/logos/schools/bgl/byu.svg";
export const ALL_AMERICAN_LOGO_URL =
  "https://raw.githubusercontent.com/ncaanext/ncaa-next-26/main/textures/SLUS-21214/replacements/general/dynasty-mode/d6ce085a9cf265a1-7d77d8b3187e07c4-00005553.png";

function resolveTeamLogo(row) {
  return row?.url === NCAA_BYU_LOGO_URL ? { ...row, url: byuLogoUrl } : row;
}

// Resolve bundled variants only for display. IndexedDB and backups retain source URLs.
export async function loadTeamLogos(dynastyId) {
  const rows = await db.teamLogos.where({ dynastyId }).toArray();
  return rows.map(resolveTeamLogo);
}

export async function loadTeamLogo(dynastyId, tgid) {
  return resolveTeamLogo(await db.teamLogos.get([dynastyId, tgid]));
}

/** Normalize a team display name to a stable key */
export function toNameKey(name) {
  return String(name ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[’']/g, "'"); // normalize apostrophes a bit
}

/** Convert GitHub blob URLs to raw URLs so <img> works reliably */
export function normalizeGithubUrl(url) {
  const u = String(url ?? "").trim();
  if (!u) return "";

  // https://github.com/<org>/<repo>/blob/<ref>/<path>
  const m = u.match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+)$/i);
  if (m) {
    const [, org, repo, ref, path] = m;
    return `https://raw.githubusercontent.com/${org}/${repo}/${ref}/${path}`;
  }

  return u;
}

/** Normalize conference id/name keys for lookup */
export function normalizeConfKey(s) {
  return String(s ?? "").trim().toLowerCase();
}

export function conferenceLogoFor(logoMap, conferenceId, conferenceName) {
  return logoMap?.get(normalizeConfKey(conferenceId)) || logoMap?.get(normalizeConfKey(conferenceName));
}

function withBaseUrl(path) {
  const raw = String(path ?? "").trim();
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw)) return raw;

  const base = import.meta.env.BASE_URL || "/";
  const baseNorm = base.endsWith("/") ? base : `${base}/`;
  const clean = raw.replace(/^\/+/, "");
  return `${baseNorm}${clean}`;
}

async function loadLogoSources() {
  const fallback = {
    team: [CSV_PATH],
    conference: [CONF_CSV_PATH],
  };

  try {
    const res = await fetch(LOGO_INDEX_PATH, { cache: "no-store" });
    if (!res.ok) return fallback;

    const json = await res.json();
    const sources = Array.isArray(json?.sources) ? json.sources : [];

    const team = [];
    const conference = [];

    for (const s of sources) {
      const type = String(s?.type ?? "").trim().toLowerCase();
      const path = withBaseUrl(s?.path);
      if (!type || !path) continue;

      if (type === "team") team.push(path);
      if (type === "conference") conference.push(path);
    }

    if (!team.length && !conference.length) return fallback;

    return {
      team: team.length ? team : fallback.team,
      conference: conference.length ? conference : fallback.conference,
    };
  } catch {
    return fallback;
  }
}

let _confLogoMapCache = null; // Map
let _confLogoMapPromise = null;
let _postseasonLogoMapCache = null; // Map
let _postseasonLogoMapPromise = null;
let _awardLogoMapCache = null; // Map
let _awardLogoMapPromise = null;

/**
 * Load conference_logos.csv from /public/logos and return a Map of lookup keys -> url.
 * - Keys include both CGID values and conference names (lowercased).
 * - URLs are normalized (GitHub blob -> raw) to work reliably in <img>.
 * - Results are memoized in-memory for the session.
 */
export async function loadConferenceLogoMap() {
  if (_confLogoMapCache) return _confLogoMapCache;
  if (_confLogoMapPromise) return _confLogoMapPromise;

  _confLogoMapPromise = (async () => {
    const { conference } = await loadLogoSources();
    if (!conference.length) return new Map();

    const map = new Map();

    for (const src of conference) {
      let text = "";
      try {
        const res = await fetch(src, { cache: "no-store" });
        if (!res.ok) continue;
        text = await res.text();
      } catch {
        continue;
      }

      const parsed = Papa.parse(text, { header: true, skipEmptyLines: true });
      const rows = parsed.data || [];

      for (const r of rows) {
        const urlRaw = r.URL ?? r.Url ?? r.url ?? r.Logo ?? r.logo ?? r.logoUrl ?? r.LogoUrl ?? "";
        const url = normalizeGithubUrl(urlRaw);
        if (!url) continue;

        const cgidVal = r.CGID ?? r.cgid ?? r.ConfId ?? r.confId ?? r.ID ?? r.id ?? "";
        const nameVal =
          r.Conference ??
          r.conference ??
          r.CNAM ??
          r.CNAME ??
          r.Name ??
          r.name ??
          r.Conf ??
          r.conf ??
          "";

        if (String(cgidVal).trim()) map.set(normalizeConfKey(cgidVal), url);
        if (String(nameVal).trim()) map.set(normalizeConfKey(nameVal), url);
      }
    }

    _confLogoMapCache = map;
    return map;
  })();

  const result = await _confLogoMapPromise;
  _confLogoMapPromise = null;
  return result;
}

/**
 * Load postseason.csv from /public/logos and return a Map of bowl name -> url.
 * - URLs are normalized (GitHub blob -> raw) to work reliably in <img>.
 * - Results are memoized in-memory for the session.
 */
export async function loadPostseasonLogoMap() {
  if (_postseasonLogoMapCache) return _postseasonLogoMapCache;
  if (_postseasonLogoMapPromise) return _postseasonLogoMapPromise;

  _postseasonLogoMapPromise = (async () => {
    let text = "";
    try {
      const res = await fetch(POSTSEASON_CSV_PATH, { cache: "no-store" });
      if (!res.ok) return new Map();
      text = await res.text();
    } catch {
      return new Map();
    }

    const parsed = Papa.parse(text, { header: true, skipEmptyLines: true });
    const rows = parsed.data || [];

    const map = new Map();
    for (const r of rows) {
      const nameRaw =
        r["Bowl Name"] ??
        r.Bowl ??
        r.BowlName ??
        r.Name ??
        r.name ??
        "";
      const urlRaw = r.URL ?? r.Url ?? r.url ?? r.Logo ?? r.logo ?? r.logoUrl ?? r.LogoUrl ?? "";
      const name = String(nameRaw ?? "").trim();
      const url = normalizeGithubUrl(urlRaw);
      if (!name || !url) continue;
      map.set(normalizeBowlName(name), url);
    }

    _postseasonLogoMapCache = map;
    return map;
  })();

  const result = await _postseasonLogoMapPromise;
  _postseasonLogoMapPromise = null;
  return result;
}

/**
 * Load award_logos.csv from /public/logos and return a Map of award name -> url.
 * - URLs are normalized (GitHub blob -> raw) to work reliably in <img>.
 * - Results are memoized in-memory for the session.
 */
export async function loadAwardLogoMap() {
  if (_awardLogoMapCache) return _awardLogoMapCache;
  if (_awardLogoMapPromise) return _awardLogoMapPromise;

  _awardLogoMapPromise = (async () => {
    let text = "";
    try {
      const res = await fetch(AWARD_CSV_PATH, { cache: "no-store" });
      if (!res.ok) return new Map();
      text = await res.text();
    } catch {
      return new Map();
    }

    const parsed = Papa.parse(text, { header: true, skipEmptyLines: true });
    const rows = parsed.data || [];

    const map = new Map();
    for (const r of rows) {
      const nameRaw = r.Award ?? r.award ?? r.Name ?? r.name ?? "";
      const urlRaw = r.URL ?? r.Url ?? r.url ?? r.Logo ?? r.logo ?? r.logoUrl ?? r.LogoUrl ?? "";
      const name = String(nameRaw ?? "").trim();
      const url = normalizeGithubUrl(urlRaw);
      if (!name || !url) continue;
      map.set(name.toLowerCase(), url);
    }

    _awardLogoMapCache = map;
    return map;
  })();

  const result = await _awardLogoMapPromise;
  _awardLogoMapPromise = null;
  return result;
}

/** Simple deterministic hash for "did the CSV change?" */
function hashString(str) {
  // djb2
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h) ^ str.charCodeAt(i);
  }
  return (h >>> 0).toString(16);
}

/**
 * Loads bundled logo CSV into logoBaseByName if:
 * - CSV exists, and
 * - content hash differs from last time
 */
export async function ensureBundledLogoBaseLoaded() {
  const { team } = await loadLogoSources();
  if (!team.length) return { loaded: false, reason: "No team logo sources configured" };

  const results = await Promise.all(
    team.map(async (src) => {
      try {
        const res = await fetch(src, { cache: "no-store" });
        if (!res.ok) return { src, ok: false, text: "", status: res.status };
        const text = await res.text();
        return { src, ok: true, text };
      } catch (e) {
        return { src, ok: false, text: "", error: e?.message || String(e) };
      }
    })
  );

  const okSources = results.filter((r) => r.ok);
  if (!okSources.length) {
    const first = results[0];
    const reason =
      first?.status != null
        ? `CSV not found (${first.status})`
        : first?.error || "Unable to load team logo CSVs";
    return { loaded: false, reason };
  }

  const hashInput = okSources.map((r) => `${r.src}\n${r.text}`).join("\n");
  const newHash = hashString(hashInput);
  const prev = await db.settings.get(CSV_HASH_KEY);
  const prevHash = prev?.value ?? null;

  if (prevHash === newHash) {
    return { loaded: true, changed: false, count: await db.logoBaseByName.count() };
  }

  const records = [];

  for (const src of okSources) {
    const parsed = Papa.parse(src.text, { header: true, skipEmptyLines: true });
    if (parsed.errors?.length) {
      return { loaded: false, reason: parsed.errors[0]?.message || "CSV parse error" };
    }

    const rows = parsed.data || [];

    for (const r of rows) {
      const team = r.Team ?? r.team ?? r.TEAM ?? r.Name ?? r.name ?? r.NAME ?? "";
      const url = r.URL ?? r.url ?? r.Url ?? "";

      const rawName = String(team ?? "").trim();
      const nameKey = toNameKey(rawName);
      const normUrl = normalizeGithubUrl(url);

      if (!rawName || !nameKey || !normUrl) continue;
      records.push({ nameKey, rawName, url: normUrl });
    }
  }

  await db.transaction("rw", db.logoBaseByName, db.settings, async () => {
    await db.logoBaseByName.clear();
    if (records.length) await db.logoBaseByName.bulkPut(records);
    await db.settings.put({ key: CSV_HASH_KEY, value: newHash });
  });

  return { loaded: true, changed: true, count: records.length };
}

/**
 * After TEAM import for a season, resolve teamLogos for that dynasty:
 * teamLogos: dynastyId + tgid -> url
 */
export async function upsertTeamLogosFromSeasonTeams({ dynastyId, seasonYear }) {
  await ensureBundledLogoBaseLoaded();

  const teams = await db.teamSeasons
    .where("[dynastyId+seasonYear]")
    .equals([dynastyId, seasonYear])
    .toArray();
  if (!teams.length) return { updated: 0 };

  const base = await db.logoBaseByName.toArray();
  const baseMap = new Map(base.map((x) => [x.nameKey, x.url]));

  const toUpsert = [];

  for (const t of teams) {
    const schoolName = String(t.tdna ?? "").trim();
    if (!schoolName) continue;
    const url = logoUrlForTeamName(schoolName, baseMap);
    if (!url) continue;

    toUpsert.push({
      dynastyId,
      tgid: t.tgid,
      url,
    });
  }

  if (!toUpsert.length) return { updated: 0 };

  await db.teamLogos.bulkPut(toUpsert);
  return { updated: toUpsert.length };
}

/**
 * Silent helper: refresh logos for the active dynasty using the most recent season.
 * This fixes cases where you updated the CSV after seasons were already imported.
 */
export async function refreshTeamLogosForActiveDynastyMostRecentSeason() {
  const active = await db.settings.get("activeDynastyId");
  const dynastyId = active?.value ?? null;
  if (!dynastyId) return { refreshed: false, reason: "no active dynasty" };

  const games = await db.games.where({ dynastyId }).toArray();
  if (!games.length) return { refreshed: false, reason: "no seasons imported" };

  const mostRecentSeason = Math.max(...games.map((g) => Number(g.seasonYear)));
  await upsertTeamLogosFromSeasonTeams({ dynastyId, seasonYear: mostRecentSeason });

  return { refreshed: true, seasonYear: mostRecentSeason };
}

// Historical records may name schools that are not in the active dynasty.
export async function loadBundledTeamLogoMap() {
  let rows = await db.logoBaseByName.toArray();
  if (!rows.length) {
    await ensureBundledLogoBaseLoaded();
    rows = await db.logoBaseByName.toArray();
  }
  return new Map(rows.map((row) => [row.nameKey, resolveTeamLogo(row).url]));
}
