import { getDynastyPostseasonWeekLabel } from "../domain/games/postseasonMeta.js";

export function buildLoadedSaveStatus(progress, seasonYear, {
  coaches = [], teams = [], games = [], previous = null, postseasonEvents, isEligibleGame = () => false,
} = {}) {
  const phase = progress.dynastyPhase?.name;
  const scheduledEvents = postseasonEvents ?? previous?.postseasonEvents ?? [];
  let label = "Unknown phase";
  if (phase === "preseason") label = "Preseason";
  else if (phase === "season" && progress.week === 0) label = "Unknown phase";
  else if (phase === "season") {
    label = getDynastyPostseasonWeekLabel({
      week: progress.week, regularSeasonWeeks: progress.regularSeasonWeeks, events: scheduledEvents,
    }) ?? `Week ${progress.week}`;
  }
  else if (phase === "offseason") label = "Offseason";
  else if (phase === "recruiting") label = progress.recruitingWeek == null
    ? "Offseason recruiting" : `Recruiting · Week ${progress.recruitingWeek}`;

  const userIds = [...new Set(coaches.filter((coach) => coach.isUser).map((coach) => String(coach.tgid)))];
  let wins = 0;
  let losses = 0;
  for (const game of games) {
    if (!isEligibleGame(game)) continue;
    const home = userIds.includes(String(game.homeTgid));
    const away = userIds.includes(String(game.awayTgid));
    if (home === away) continue;
    const homeScore = Number(game.homeScore);
    const awayScore = Number(game.awayScore);
    if (!Number.isFinite(homeScore) || !Number.isFinite(awayScore) || homeScore === awayScore) continue;
    if ((home && homeScore > awayScore) || (away && awayScore > homeScore)) wins += 1;
    else losses += 1;
  }
  const teamName = userIds.length === 1
    ? teams.find((team) => String(team.tgid) === userIds[0])?.tdna || ""
    : userIds.length > 1 ? "Multiple User Teams" : "";
  return {
    seasonYear, week: progress.week, recruitingWeek: progress.recruitingWeek ?? null, label,
    postseasonEvents: scheduledEvents,
    teamName: teamName || previous?.teamName || "",
    userTeamIds: userIds.length ? userIds : previous?.userTeamIds || [],
    record: userIds.length ? `${wins}-${losses}` : previous?.record || null,
  };
}
