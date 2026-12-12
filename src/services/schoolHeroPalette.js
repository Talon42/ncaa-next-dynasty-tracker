import olderSecondaryColors from "./athleticSecondaryColors.json" with { type: "json" };
import { getTeamPalette } from "./teamColorService.js";

export function schoolHeroSecondaryColor(school, mascot) {
  const palette = getTeamPalette(school, mascot);
  if (palette) return palette.secondary;
  // Keep the existing display for schools absent from the verified catalog.
  const key = [school, mascot].filter(Boolean).join(" ").toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
  return Object.hasOwn(olderSecondaryColors, key) ? olderSecondaryColors[key] : null;
}

export function schoolHeroAccentColor(school, mascot) {
  const secondary = schoolHeroSecondaryColor(school, mascot);
  return secondary === "#FFFFFF" ? (getTeamPalette(school, mascot)?.primary ?? null) : secondary;
}
