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
