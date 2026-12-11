// Expanded NCAA Next rosters encode PGID as TGID * 85 + roster slot.
export const PLAYER_IDS_PER_TEAM = 85;

export function calcTeamIdFromPgid(pgid) {
  const raw = Number(pgid);
  if (!Number.isFinite(raw)) return null;
  const tgid = Math.floor(raw / PLAYER_IDS_PER_TEAM);
  return tgid > 0 ? String(tgid) : null;
}

// TEAM's four impact-player slots are offsets within the school's roster.
// 127 is unassigned; zero is a valid slot, not a missing value.
export function impactPlayerIds(team) {
  const fields = ["TPIO", "TPID", "TSI1", "TSI2"];
  const number = (value) => value == null || String(value).trim() === "" ? NaN : Number(value);
  const tgid = number(team.TGID);
  const slots = fields.map((field) => number(team[field]));
  if (!Number.isSafeInteger(tgid) || tgid <= 0 || !slots.some(Number.isInteger)) return undefined;
  return [...new Set(slots.filter((slot) => Number.isInteger(slot) && slot >= 0 && slot < PLAYER_IDS_PER_TEAM))]
    .map((slot) => tgid * PLAYER_IDS_PER_TEAM + slot);
}
