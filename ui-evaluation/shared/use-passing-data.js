import { useEffect, useMemo, useState } from "react";
import dataset from "../data/2026.json";
import { displayStat } from "./display-stat.js";

const defaults = { season: "2026", conference: "All", team: "All", search: "", sort: "passYds", direction: "desc" };
function initialFilters() {
  try {
    const params = new URLSearchParams(location.search);
    const encoded = params.get("filters");
    return { ...defaults, ...(encoded ? JSON.parse(encoded) : {}) };
  } catch { return defaults; }
}
const compare = (left, right, direction) => {
  if (left == null && right == null) return 0;
  if (left == null) return 1;
  if (right == null) return -1;
  if (typeof left === "number" && typeof right === "number") return (left - right) * (direction === "desc" ? -1 : 1);
  return String(left).localeCompare(String(right)) * (direction === "desc" ? -1 : 1);
};

export function usePassingData() {
  const [filters, setFilters] = useState(initialFilters);
  const teams = useMemo(() => [...new Map(dataset.rows.map((row) => [row.tgid, { id: row.tgid, name: row.teamName, conference: row.conference }])).values()]
    .sort((a, b) => a.name.localeCompare(b.name)), []);
  const conferences = useMemo(() => [...new Set(teams.map((team) => team.conference))].sort(), [teams]);
  const teamOptions = useMemo(() => teams.filter((team) => filters.conference === "All" || team.conference === filters.conference), [teams, filters.conference]);
  const rows = useMemo(() => dataset.rows.filter((row) =>
    (filters.conference === "All" || row.conference === filters.conference)
    && (filters.team === "All" || row.tgid === filters.team)
    && row.playerName.toLowerCase().includes(filters.search.trim().toLowerCase()))
    .sort((a, b) => compare(filters.sort === "playerName" ? a.playerName : a[filters.sort], filters.sort === "playerName" ? b.playerName : b[filters.sort], filters.direction)), [filters]);
  const rankedRows = useMemo(() => {
    const lowerIsBetter = ["passInt", "passSacks"].includes(filters.sort);
    const bestFirst = lowerIsBetter ? filters.direction === "asc" : filters.direction === "desc";
    const result = new Array(rows.length);
    let previous = Symbol("first"); let rank = 0;
    const indexes = bestFirst ? rows.keys() : [...rows.keys()].reverse();
    let offset = 0;
    for (const index of indexes) {
      const row = rows[index];
      const raw = filters.sort === "playerName" ? row.playerName : row[filters.sort];
      const value = raw == null ? null : typeof raw === "number" ? Number(raw.toFixed(6)) : String(raw).toLowerCase();
      if (offset === 0 || value !== previous) { rank += 1; previous = value; }
      result[index] = { ...row, rank };
      offset += 1;
    }
    return result;
  }, [rows, filters.sort, filters.direction]);
  useEffect(() => { window.parent.postMessage({ type: "filters", value: filters }, location.origin); }, [filters]);
  function update(key, value) { setFilters((current) => ({ ...current, [key]: value })); }
  function sortBy(key) {
    setFilters((current) => current.sort === key
      ? { ...current, direction: current.direction === "asc" ? "desc" : "asc" }
      : { ...current, sort: key, direction: key === "playerName" ? "asc" : "desc" });
  }
  function reset() { setFilters(defaults); }
  return { data: dataset, rows: rankedRows, filters, update, sortBy, reset, teams: teamOptions, conferences };
}
