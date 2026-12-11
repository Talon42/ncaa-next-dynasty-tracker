// An explicit edition or All Weeks beats the default suggested by the loaded save.
export function scheduleWeekForSelection(availableWeeks, requestedWeek, activeWeek) {
  if (requestedWeek != null) {
    return /^\d+$/.test(requestedWeek) && availableWeeks.includes(Number(requestedWeek))
      ? String(Number(requestedWeek)) : "All";
  }
  if (!Number.isInteger(activeWeek) || !availableWeeks.length) return "All";
  return String(availableWeeks.findLast((week) => week <= activeWeek) ?? availableWeeks[0]);
}
