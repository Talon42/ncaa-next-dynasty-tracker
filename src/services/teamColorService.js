import teamColors from "./teamBrandColors.json" with { type: "json" };

function nameKey(name) {
  return String(name ?? "").toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
}

const paletteByName = new Map(teamColors.flatMap(({ school, colors, aliases = [] }) =>
  [school, ...aliases].map((name) => [nameKey(name), colors])));

export function getTeamPalette(school, mascot) {
  // Prefer a full identity if a mascot was supplied. A custom team should not
  // accidentally borrow another school's colors just because the city matches.
  const key = nameKey([school, mascot].filter(Boolean).join(" "));
  const colors = paletteByName.get(key);
  if (!colors) return null;
  const [primary = null, secondary = null, tertiary = null] = colors;
  return { primary, secondary, tertiary };
}

function isNeutral(hex) {
  return hex == null || hex === "#000000" || hex === "#FFFFFF";
}

export async function pickTeamPrimaryColor(teamName) {
  return getTeamPalette(teamName)?.primary ?? null;
}

function teamColorOptions(teamName) {
  const team = getTeamPalette(teamName);
  return team ? [team.primary, team.secondary, team.tertiary] : [];
}

export async function pickTeamAccentColor(teamName) {
  return teamColorOptions(teamName).find((color) => !isNeutral(color)) ?? null;
}

export function relativeLuminance(hex) {
  const [r, g, b] = [1, 3, 5].map((offset) => {
    const c = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
  });
  return r * .2126 + g * .7152 + b * .0722;
}

// Keep dark lettering readable and the label distinct from a dark header.
export async function pickTeamRatingAccentColor(teamName) {
  return teamColorOptions(teamName).find((color) => !isNeutral(color) && relativeLuminance(color) >= .23) ?? null;
}
