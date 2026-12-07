import { useEffect, useState } from "react";
import { db } from "../database/db";
import { positionLabel } from "../domain/players/playerStatsUtils";
import { isSeniorBowlTeam } from "../domain/games/gameResults";

function findMatches(q, { teamRows, coachRows, bowlRows, playerRows, identityRows }) {
  const identityByUid = new Map(
    identityRows
      .map((r) => {
        const uid = String(r.playerUid ?? "").trim();
        return uid ? [uid, r] : null;
      })
      .filter(Boolean)
  );

  const teamLatestByTgid = new Map();
  for (const t of teamRows) {
    if (isSeniorBowlTeam(t.tgid)) continue;
    const tgid = String(t.tgid ?? "");
    if (tgid) teamLatestByTgid.set(tgid, t);
  }

  const coachLatestByCcid = new Map();
  for (const c of coachRows) {
    if (isSeniorBowlTeam(c.tgid)) continue;
    const ccid = String(c.ccid ?? "");
    if (ccid) coachLatestByCcid.set(ccid, c);
  }

  const playerLatestByUid = new Map();
  for (const p of playerRows) {
    if (isSeniorBowlTeam(p.tgid)) continue;
    const uid = String(p.playerUid ?? "").trim() || `pgid:${String(p.pgid ?? "").trim()}`;
    if (!uid) continue;
    playerLatestByUid.set(uid, { ...p });
  }

  const results = [];
  const addResult = (item) => results.push(item);
  const scoreOf = (text) => {
    const s = String(text ?? "").toLowerCase();
    if (!s) return null;
    if (s.startsWith(q)) return 0;
    if (s.includes(q)) return 1;
    return null;
  };

  for (const t of teamLatestByTgid.values()) {
    const name = `${String(t.tdna ?? "").trim()} ${String(t.tmna ?? "").trim()}`.trim();
    const score = scoreOf(name) ?? scoreOf(t.tgid);
    if (score == null) continue;
    addResult({
      type: "Team",
      label: name || `TGID ${t.tgid}`,
      href: `/team/${t.tgid}`,
      score,
    });
  }

  for (const c of coachLatestByCcid.values()) {
    const first = String(c.firstName ?? "").trim();
    const last = String(c.lastName ?? "").trim();
    const name = `${first} ${last}`.trim();
    const score = scoreOf(name) ?? scoreOf(c.ccid);
    if (score == null) continue;
    addResult({
      type: "Coach",
      label: name || `Coach ${c.ccid}`,
      href: `/coach/${c.ccid}`,
      score,
    });
  }

  for (const p of playerLatestByUid.values()) {
    const playerUid = String(p.playerUid ?? "").trim();
    if (!playerUid) continue;
    const identity = identityByUid.get(playerUid) || null;
    const first = String(identity?.firstName ?? p.firstName ?? "").trim();
    const last = String(identity?.lastName ?? p.lastName ?? "").trim();
    const name = `${first} ${last}`.trim();
    const score = scoreOf(name);
    if (score == null) continue;
    const tgid = String(p.tgid ?? "").trim();
    const teamRow = tgid ? teamLatestByTgid.get(tgid) || null : null;
    const teamName = teamRow
      ? `${String(teamRow.tdna ?? "").trim()} ${String(teamRow.tmna ?? "").trim()}`.trim()
      : tgid
        ? `TGID ${tgid}`
        : "Unknown Team";
    const posLabel = positionLabel(p.position) || "Unknown Pos";
    const labelName = name || "Unknown Player";
    const label = `${labelName}, ${posLabel}, ${teamName}`;
    addResult({
      type: "Player",
      label,
      href: `/player/${playerUid}`,
      score,
    });
  }

  const seenBowls = new Set();
  for (const b of bowlRows) {
    const name = String(b.bnme ?? "").trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seenBowls.has(key)) continue;
    const score = scoreOf(name);
    if (score == null) continue;
    seenBowls.add(key);
    addResult({
      type: "Bowl",
      label: name,
      href: `/postseason/bowl?name=${encodeURIComponent(name)}`,
      score,
    });
  }

  results.sort((a, b) => {
    if (a.score !== b.score) return a.score - b.score;
    return a.label.localeCompare(b.label);
  });
  return results.slice(0, 12);
}

export default function useGlobalSearch(activeId, clearingStorage) {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);

  useEffect(() => {
    if (clearingStorage) return;
    if (!activeId) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }

    const q = String(searchQuery ?? "").trim().toLowerCase();
    if (q.length < 2) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }

    let alive = true;
    setSearchLoading(true);
    const timer = setTimeout(() => {
      (async () => {
        const [teamRows, coachRows, bowlRows, playerRows, identityRows] = await Promise.all([
          db.latestTeamSeasons.where({ dynastyId: activeId }).toArray(),
          db.latestCoaches.where({ dynastyId: activeId }).toArray(),
          db.bowlGames.where({ dynastyId: activeId }).toArray(),
          db.latestPlayerSeasons.where({ dynastyId: activeId }).toArray(),
          db.playerIdentities.where({ dynastyId: activeId }).toArray(),
        ]);

        if (!alive) return;

        setSearchResults(findMatches(q, { teamRows, coachRows, bowlRows, playerRows, identityRows }));
        setSearchLoading(false);
      })().catch(() => {
        if (!alive) return;
        setSearchLoading(false);
      });
    }, 200);

    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [activeId, searchQuery]);

  return { searchQuery, setSearchQuery, searchResults, searchLoading };
}
