export function getVal(row, key) {
  if (!row) return null;

  // If the stat key includes uppercase, treat it as case-sensitive and do NOT fallback.
  if (/[A-Z]/.test(String(key))) {
    const v = row[key];
    return v !== undefined && v !== null ? v : null;
  }

  const direct = row[key];
  if (direct !== undefined && direct !== null) return direct;

  const lk = String(key).toLowerCase();
  const v = row.__lc?.[lk];
  return v !== undefined && v !== null ? v : null;
}

const LOWER_IS_BETTER = new Set([
  "defTotYds", "defTotYpg", "tsdp", "defPassYpg", "tsdy", "defRushYpg", "defPtsPerGame",
  "tsdr", "tsdt", "tsdf", "tspe", "penPerGame", "tspy",
]);

function comparable(value) {
  if (value == null) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const text = String(value).trim();
  if (!text) return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : text.toLowerCase();
}

export function orderTeamStatRows(rows, key, direction) {
  const sorted = rows.map((row) => ({ row, value: comparable(getVal(row, key)) }));
  const multiplier = direction === "desc" ? -1 : 1;
  sorted.sort((a, b) => {
    if (a.value == null) return b.value == null ? 0 : 1;
    if (b.value == null) return -1;
    if (typeof a.value === "number" && typeof b.value === "number") {
      return (a.value - b.value) * multiplier;
    }
    return String(a.value).localeCompare(String(b.value)) * multiplier;
  });

  const firstMissing = sorted.findIndex(({ value }) => value == null);
  const count = firstMissing < 0 ? sorted.length : firstMissing;
  const rankLabels = Array(sorted.length).fill("");
  const bestFirst = key === "teamName" || direction === (LOWER_IS_BETTER.has(key) ? "asc" : "desc");
  for (let first = 0; first < count;) {
    let end = first + 1;
    while (end < count && sorted[end].value === sorted[first].value) end++;
    // Competition ranks skip all occupied places. In either sort direction the
    // first visible row of a tied group carries its rank.
    rankLabels[first] = bestFirst ? first + 1 : count - end + 1;
    first = end;
  }
  return { sortedRows: sorted.map(({ row }) => row), rankLabels };
}
