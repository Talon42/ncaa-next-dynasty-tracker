import { useEffect, useMemo, useState } from "react";
import dataset from "../data/2026.json";
import { getPlayerStatsPageDefs, getGpForTab, rowHasStatsForTab } from "../../src/domain/players/playerStatsUtils.js";
import { valueForStat } from "../../src/features/players/playerStatValues.js";

const defaults = { season: "2026", conference: "All", team: "All", position: "All", search: "", qualifier: false, sort: "playerName", direction: "asc" };
const positionOrder = ["QB", "HB", "FB", "WR", "TE", "OT", "OG", "C", "Edge", "DT", "LB", "CB", "SS", "FS", "K", "P"];
const worseWhenHigher = new Set(["passSacks", "passInt"]);
const categoryByPosition = new Map([
  ["LE", "Edge"], ["RE", "Edge"], ["LOLB", "LB"], ["MLB", "LB"], ["ROLB", "LB"],
  ["LT", "OT"], ["RT", "OT"], ["LG", "OG"], ["RG", "OG"],
]);

function initialFilters() {
  try {
    const encoded = new URLSearchParams(location.search).get("filters");
    const value = encoded ? JSON.parse(encoded) : {};
    return { ...defaults, ...value, qualifier: Boolean(value.qualifier) };
  } catch { return defaults; }
}

const positionCategory = (position) => categoryByPosition.get(position) || position;
function compareValues(left, right, direction) {
  if (left == null && right == null) return 0;
  if (left == null) return 1;
  if (right == null) return -1;
  const result = typeof left === "number" && typeof right === "number"
    ? left - right
    : String(left).localeCompare(String(right));
  return result * (direction === "desc" ? -1 : 1);
}
function sortValue(row, key) {
  if (key === "playerName") return row.playerSortName;
  if (key === "position") return row.positionCode;
  if (key === "classYear") return row.classYearCode;
  if (key === "gp") return getGpForTab(row, "Passing");
  return key === "teamName" || key === "position" || key === "classYear" ? row[key] : valueForStat(row, key, "Passing");
}
function rankValue(row, key) {
  const value = sortValue(row, key);
  if (value == null) return null;
  return typeof value === "number" && Number.isFinite(value) ? Number(value.toFixed(6)) : String(value).trim().toLowerCase();
}

export function usePassingData() {
  const [filters, setFilters] = useState(initialFilters);
  const definitions = useMemo(() => getPlayerStatsPageDefs("Passing"), []);
  const teams = useMemo(() => [...new Map(dataset.rows.map((row) => [row.tgid, { id: row.tgid, name: row.teamName, conference: row.conference }])).values()]
    .sort((a, b) => a.name.localeCompare(b.name)), []);
  const conferences = useMemo(() => [...new Set(teams.map((team) => team.conference))].sort(), [teams]);
  const teamOptions = useMemo(() => teams.filter((team) => filters.conference === "All" || team.conference === filters.conference), [teams, filters.conference]);
  const positionOptions = useMemo(() => {
    const present = new Set(dataset.rows.map((row) => positionCategory(row.position)));
    return positionOrder.filter((position) => present.has(position));
  }, []);

  const rows = useMemo(() => {
    const search = filters.search.trim().toLowerCase();
    const selected = dataset.rows.filter((row) => {
      if (filters.conference !== "All" && row.conference !== filters.conference) return false;
      if (filters.team !== "All" && row.tgid !== filters.team) return false;
      if (filters.position !== "All" && positionCategory(row.position) !== filters.position) return false;
      if (search && !row.playerName.toLowerCase().includes(search) && !String(row.pgid).toLowerCase().includes(search)) return false;
      if (!rowHasStatsForTab(row, definitions, "Passing")) return false;
      if (filters.qualifier && (!row.teamGames || Number(row.passAtt ?? 0) / row.teamGames < 14)) return false;
      return true;
    });
    return selected.sort((a, b) => compareValues(sortValue(a, filters.sort), sortValue(b, filters.sort), filters.direction));
  }, [definitions, filters]);

  const rankedRows = useMemo(() => {
    const neutral = ["playerName", "teamName", "position", "classYear"].includes(filters.sort);
    const bestIsLower = worseWhenHigher.has(filters.sort);
    const bestFirst = neutral || (bestIsLower ? filters.direction === "asc" : filters.direction === "desc");
    let previous = Symbol("first");
    let rank = 0;
    const result = new Array(rows.length);
    const indexes = bestFirst ? rows.keys() : [...rows.keys()].reverse();
    for (const index of indexes) {
      const value = rankValue(rows[index], filters.sort);
      if (index === 0 || index === rows.length - 1 || value !== previous) {
        // Rank ties follow production Player Stats, while null stat values never tie with each other as ranked leaders.
        if (rank === 0 || value !== previous) rank += 1;
        previous = value;
      }
      result[index] = { ...rows[index], rank };
    }
    return result;
  }, [rows, filters.sort, filters.direction]);

  useEffect(() => { window.parent.postMessage({ type: "filters", value: filters }, location.origin); }, [filters]);
  function update(key, value) { setFilters((current) => ({ ...current, [key]: value })); }
  function sortBy(key) {
    setFilters((current) => current.sort === key
      ? { ...current, direction: current.direction === "asc" ? "desc" : "asc" }
      : { ...current, sort: key, direction: "desc" });
  }
  function reset() { setFilters(defaults); }
  return { data: dataset, rows: rankedRows, filters, update, sortBy, reset, teams: teamOptions, conferences, positions: positionOptions, columns: definitions };
}
