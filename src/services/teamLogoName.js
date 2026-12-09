export function normalizeTeamNameKey(name) {
  return String(name ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[’']/g, "'");
}

export function logoUrlForTeamName(teamName, logosByNameKey) {
  return logosByNameKey.get(normalizeTeamNameKey(teamName)) || "";
}
