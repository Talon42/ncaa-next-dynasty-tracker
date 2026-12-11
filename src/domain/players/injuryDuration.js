// NCAA DB Editor's INJL lookup, corroborated against the save's 8-bit field:
// https://github.com/antdroidx/NCAA-DB-Editor/blob/2408f00ad471f40951030eaaf39cd5ddf02a0719/NCAA_XDBE/Resources/injuries/INJL.csv
export function decodeInjuryDuration(length) {
  if (!Number.isInteger(length) || length < 0 || length > 255) return {};
  if (length >= 254) return { weeksRemaining: null, returnStatus: "season" };
  if (length >= 15) return { weeksRemaining: Math.floor((length - 15) / 20) + 1 };
  if (length === 14) return { weeksRemaining: null, returnStatus: "game" };
  if (length >= 11) return { weeksRemaining: null, quartersRemaining: length - 10 };
  return { weeksRemaining: null, returnStatus: "willReturn" };
}

export function injuryDurationLabel({ weeksRemaining, returnStatus, quartersRemaining }) {
  if (Number.isInteger(weeksRemaining)) return `${weeksRemaining} ${weeksRemaining === 1 ? "Week" : "Weeks"}`;
  if (Number.isInteger(quartersRemaining)) return `${quartersRemaining} ${quartersRemaining === 1 ? "Quarter" : "Quarters"}`;
  if (returnStatus === "game") return "Out for Game";
  if (returnStatus === "willReturn") return "Will Return";
  // Existing snapshots wrote an explicit null only for the 254/255 codes.
  if (returnStatus === "season" || (returnStatus == null && weeksRemaining === null)) return "Out for Season";
  return "No return date";
}
