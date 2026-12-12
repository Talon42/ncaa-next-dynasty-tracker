import olderSecondaryColors from "./athleticSecondaryColors.json" with { type: "json" };
import { getTeamPalette, relativeLuminance } from "./teamColorService.js";

export function schoolHeroSecondaryColor(school, mascot) {
  const palette = getTeamPalette(school, mascot);
  if (palette) return palette.secondary;
  // Keep the existing display for schools absent from the verified catalog.
  const key = [school, mascot].filter(Boolean).join(" ").toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
  return Object.hasOwn(olderSecondaryColors, key) ? olderSecondaryColors[key] : null;
}

const LIGHT_GRADIENT_MIN = 0.25;
const DARK_ACCENT_MAX = 0.15;

export function schoolHeroColors(school, mascot) {
  const { primary = null, secondary = schoolHeroSecondaryColor(school, mascot), tertiary } =
    getTeamPalette(school, mascot) ?? {};
  const distinctTertiary = tertiary && tertiary !== "#FFFFFF" && tertiary !== primary ? tertiary : null;
  const accent = secondary === "#FFFFFF" || secondary === primary ? (distinctTertiary ?? primary) : secondary;
  // Only swap presentation roles, not the stored colors or other team cards.
  if (primary && accent && primary !== "#000000"
    && (accent === "#000000" || (relativeLuminance(primary) >= LIGHT_GRADIENT_MIN
      && relativeLuminance(accent) <= DARK_ACCENT_MAX))) {
    return { gradient: accent, accent: primary };
  }
  return { gradient: primary, accent };
}
