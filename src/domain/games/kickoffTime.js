// SCHD.GTOD is minutes past midnight. Do not wrap unverified out-of-range codes.
export function kickoffMinutesFromSave(value) {
  if (typeof value !== "number" && (typeof value !== "string" || !/^\d+$/.test(value.trim()))) return null;
  const minutes = Number(value);
  return Number.isInteger(minutes) && minutes >= 0 && minutes < 1440 ? minutes : null;
}

export function formatKickoffTime(minutes) {
  const value = kickoffMinutesFromSave(minutes);
  if (value == null) return null;
  const hour = Math.floor(value / 60);
  const two = (number) => String(number).padStart(2, "0");
  return { label: `${hour % 12 || 12}:${two(value % 60)} ${hour < 12 ? "AM" : "PM"}`,
    dateTime: `${two(hour)}:${two(value % 60)}` };
}
