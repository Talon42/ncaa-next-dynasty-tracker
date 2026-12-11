import { findMagazineChampionshipFinal } from "../../domain/games/magazineChampionship.js";
import { isNationalChampionshipBowl } from "../../domain/games/postseasonMeta.js";
import { calcTeamIdFromPgid } from "../../domain/players/playerRosterIds.js";
import { buildPrluLurtByLuvl, prluLurtFromLuvl } from "../../domain/recruiting/prlu.js";

const slot = (row) => `${row.SEWN}:${row.SGNM}`;
const nameOf = (player) => [player?.FirstName, player?.LastName].filter(Boolean).join(" ");
const norm = (text) => String(text ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function buildDynastyHomeExtras({ covers, injuries, quarters, schedule, bowls, teams, players, ratings }) {
  const playerById = new Map(players.filter((p) => p.PTYP !== 3).map((p) => [p.PGID, p]));
  const teamById = new Map(teams.map((team) => [String(team.TGID), team]));
  const teamIdOf = (player) => String(player.TGID || calcTeamIdFromPgid(player.PGID));
  const ratingsLookup = injuries?.length ? buildPrluLurtByLuvl(ratings) : null;
  // Across preseason → Week 1 and Week 1 → Week 6, ordinary durations
  // count down by 20 per advance. 254+ is a special value, not a week count.
  const injuryLengths = new Map();
  for (const { PGID, INJL } of injuries ?? []) {
    if (INJL > 0) injuryLengths.set(PGID, Math.max(injuryLengths.get(PGID) ?? 0, INJL));
  }
  const injuryReport = injuries && [...injuryLengths].flatMap(([id, length]) => {
    const player = playerById.get(id);
    if (!player) return [];
    const rating = prluLurtFromLuvl(player.POVR, ratingsLookup);
    const overall = rating >= 0 && rating <= 99 && rating != null ? rating : null;
    const name = nameOf(player);
    const teamId = teamIdOf(player);
    const team = teamById.get(teamId);
    if (!team || !name) return [];
    return [{ sourcePlayerId: id, name, teamId, teamName: team.TDNA || team.TMNA, position: player.PPOS, jersey: player.PJEN, classYear: player.PYER, overall, weeksRemaining: length < 254 ? Math.ceil(length / 20) : null }];
  }).sort((a, b) => (b.overall ?? -1) - (a.overall ?? -1) || a.name.localeCompare(b.name));

  const periodsByGame = new Map();
  for (const row of quarters ?? []) {
    const key = slot(row);
    if (!periodsByGame.has(key)) periodsByGame.set(key, []);
    periodsByGame.get(key).push(row);
  }
  const titleSlots = new Map((bowls ?? []).filter((row) => isNationalChampionshipBowl(row.BNME))
    .map((row) => [slot(row), row.BNME]));
  const titleGames = schedule.flatMap((row) => {
    const bowlName = titleSlots.get(slot(row));
    return bowlName && (row.GSTA === 1 || row.GSTA === 2) ? [{
      week: row.SEWN, homeTgid: row.GHTG, awayTgid: row.GATG, homeScore: row.GHSC, awayScore: row.GASC, bowlName, row,
    }] : [];
  });
  const magazineCovers = covers?.flatMap(({ SEWN: week, TGID, PGID, MHTX, MCTX }) => {
    const headline = MHTX.trim();
    if (!headline) return [];
    const teamId = String(TGID);
    const summary = MCTX.trim();
    const featured = playerById.get(PGID);
    const normalizedSummary = ` ${norm(summary)} `;
    const surname = norm(featured?.LastName);
    const featuredPlayer = featured && teamId === teamIdOf(featured) && surname && normalizedSummary.includes(` ${surname} `)
      ? nameOf(featured) : null;
    // A printed final, the cover's team, a named opponent, and an adjacent date
    // must all agree. Headlines that are previews or have no match stay text-only.
    const scores = [...summary.matchAll(/\b(\d{1,3})\s*[-–—]\s*(\d{1,3})\b/g)]
      .map(([, a, b]) => [Math.min(+a, +b), Math.max(+a, +b)]);
    const matches = scores.length ? schedule.filter((row) => {
      if (row.SEWN !== week && row.SEWN !== week - 1) return false;
      if (row.GSTA !== 1 && row.GSTA !== 2) return false;
      const home = String(row.GHTG) === teamId;
      if (!home && String(row.GATG) !== teamId) return false;
      const opponent = teamById.get(String(home ? row.GATG : row.GHTG));
      const opponentNamed = [opponent?.TDNA, opponent?.TMNA].some((value) =>
        norm(value).length >= 3 && normalizedSummary.includes(` ${norm(value)} `));
      return opponentNamed && scores.some(([lo, hi]) => lo === Math.min(row.GASC, row.GHSC) && hi === Math.max(row.GASC, row.GHSC));
    }) : [];
    const championship = findMagazineChampionshipFinal({ teamId, week, summary }, titleGames);
    const row = championship?.row ?? (matches.length === 1 ? matches[0] : null);
    const game = row && {
      week: row.SEWN, awayTeamId: String(row.GATG), homeTeamId: String(row.GHTG),
      awayScore: row.GASC, homeScore: row.GHSC,
      ...(championship && { label: "National Championship" }),
      periods: validatedPeriods(periodsByGame.get(slot(row)), row),
    };
    return [{ week, teamId, headline, summary, ...(featuredPlayer && { featuredPlayer, featuredPlayerId: PGID }), ...(game && { game }) }];
  });
  const poll = (key) => teams.flatMap((team) => {
    const rank = Number(team[key]);
    return Number.isInteger(rank) && rank >= 1 && rank <= 25 ? [{ teamId: String(team.TGID), rank }] : [];
  }).sort((a, b) => a.rank - b.rank);
  const dynastyPolls = teams.some((team) => team.TMRK != null) ? { ap: poll("TMRK"), bowl: poll("TBRK") } : undefined;
  return {
    notableInjuries: injuryReport?.filter(({ overall }) => overall >= 85),
    additionalInjuries: injuryReport?.filter(({ overall }) => overall == null || overall < 85),
    magazineCovers, dynastyPolls,
  };
}

function validatedPeriods(rows, final) {
  if (!rows || rows.length < 4) return [];
  const sorted = [...rows].sort((a, b) => a.GQTR - b.GQTR);
  if (sorted.some((row, index) => row.GQTR !== index + 1)) return [];
  if (sorted.reduce((total, row) => total + row.GASC, 0) !== final.GASC ||
      sorted.reduce((total, row) => total + row.GHSC, 0) !== final.GHSC) return [];
  return sorted.map((row) => ({ period: row.GQTR, away: row.GASC, home: row.GHSC }));
}
