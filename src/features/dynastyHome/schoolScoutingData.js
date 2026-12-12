import { BASE_DEFENSE_LABELS, OFFENSE_TYPE_LABELS, PLAYBOOK_LABELS } from "../../domain/coaches/coachSchemes.js";
import { featuredSeasonStats } from "./homeStats.js";

export function schoolScoutingSchemes(coach) {
  const defense = BASE_DEFENSE_LABELS[coach?.baseDefenseId];
  // The playbook is the more specific scheme; the imported offense type is the fallback.
  const offense = PLAYBOOK_LABELS[coach?.playbookId] ?? OFFENSE_TYPE_LABELS[coach?.offenseTypeId];
  return { offense, defense };
}

export function schoolScoutingPlayers(impact = [], fallback = []) {
  if (!impact.length) return { designated: false, players: fallback.map(({ stat, ...player }) => ({
    ...player, stats: stat ? [stat] : [],
  })) };
  return { designated: true, players: impact.map((player) => ({
    ...player, overall: player.povr,
    stats: featuredSeasonStats(null, player).filter(({ value }) => value > 0).slice(0, 2),
  })) };
}
