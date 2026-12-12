import olderSecondaryColors from "./athleticSecondaryColors.json" with { type: "json" };
import { getTeamPalette, relativeLuminance } from "./teamColorService.js";

export function schoolHeroSecondaryColor(school, mascot) {
  const palette = getTeamPalette(school, mascot);
  if (palette) return palette.secondary;
  // Keep the existing display for schools absent from the verified catalog.
  const key = [school, mascot].filter(Boolean).join(" ").toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
  return Object.hasOwn(olderSecondaryColors, key) ? olderSecondaryColors[key] : null;
}

export function schoolHeroPalette(school, mascot) {
  const secondary = schoolHeroSecondaryColor(school, mascot);
  const color = secondary === "#FFFFFF" ? getTeamPalette(school, mascot)?.primary : secondary;
  // Use a light backing for low-luminance secondary colors, not a different ink color.
  return color ? { color, lightBacking: relativeLuminance(color) < .19 } : null;
}
