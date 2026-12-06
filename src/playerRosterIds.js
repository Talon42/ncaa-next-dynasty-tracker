// Expanded NCAA Next rosters encode PGID as TGID * 85 + roster slot.
export const PLAYER_IDS_PER_TEAM = 85;

export function calcTeamIdFromPgid(pgid) {
  const raw = Number(pgid);
  if (!Number.isFinite(raw)) return null;
  const tgid = Math.floor(raw / PLAYER_IDS_PER_TEAM);
  return tgid > 0 ? String(tgid) : null;
}
