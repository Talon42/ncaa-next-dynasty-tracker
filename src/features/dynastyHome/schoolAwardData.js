import { CONFERENCES_BY_CGID } from "../../domain/games/conferences.js";

const HONOR_TIER = ["First-Team", "Second-Team", "Freshman"];

export function groupSchoolAwards({ roster, teamIds, awards, honors }) {
  const result = new Map();
  const players = new Map(roster.filter((row) => row.playerUid && teamIds.has(String(row.tgid)))
    .map((row) => [row.playerUid, row]));
  const add = (row, label, order, awardName, conferenceId) => {
    const player = players.get(row.playerUid);
    if (!label || !player) return;
    const teamId = String(player.tgid);
    if (!result.has(teamId)) result.set(teamId, new Map());
    const school = result.get(teamId);
    if (!school.has(row.playerUid)) school.set(row.playerUid, { player, distinctions: new Map() });
    school.get(row.playerUid).distinctions.set(label, { label, order, awardName, conferenceId });
  };
  // Only actual award winners and selection tables are passed here, not roster accolades.
  for (const row of awards) {
    const label = String(row.awardName ?? "").trim();
    if (label && !/pride stickers?/i.test(label)) add(row, label, 0, label);
  }
  for (const row of honors) {
    const scope = String(row.cgid ?? "").trim();
    const national = scope === "15";
    const conference = CONFERENCES_BY_CGID[scope];
    if (!national && !conference) continue;
    const tier = row.ttyp == null ? "" : HONOR_TIER[Number(row.ttyp)];
    const honor = national ? "All-American" : `All-Conference (${conference})`;
    add(row, [tier, honor].filter(Boolean).join(" "), national ? 1 : 2, undefined, national ? undefined : scope);
  }
  return new Map([...result].map(([teamId, school]) => [teamId, [...school.values()].map(({ player, distinctions }) => ({
    player,
    honors: [...distinctions.values()].sort((a, b) => a.order - b.order || a.label.localeCompare(b.label)),
  }))]));
}
