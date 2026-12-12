import olderSecondaryColors from "./athleticSecondaryColors.json" with { type: "json" };
import { getTeamPalette, relativeLuminance } from "./teamColorService.js";

function schoolIdentityKey(school, mascot) {
  return [school, mascot].filter(Boolean).join(" ").toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
}

// Explicit banner art direction; these are not changes to any stored team palette.
const heroOverrides = new Map([
  ["dukebluedevils", { accent: "#00539B" }],
  ["stanfordcardinal", { gradient: "#2E2D29", accent: "#8C1515" }],
  ["templeowls", { accent: "#FFFFFF" }],
  ["tulsagoldenhurricane", { accent: "#C5B783" }],
  ["houstoncougars", { accent: "#FFFFFF" }],
  ["utahutes", { gradient: "#000000", accent: "#CC0000" }],
  ["michiganstatespartans", { accent: "#FFFFFF" }],
  ["northwesternwildcats", { accent: "#FFFFFF" }],
  ["ohiostatebuckeyes", { accent: "#FFFFFF" }],
  ["pennstatenittanylions", { accent: "#FFFFFF" }],
  ["wisconsinbadgers", { accent: "#FFFFFF" }],
  ["arkansasrazorbacks", { accent: "#FFFFFF" }],
  ["boisestatebroncos", { accent: "#FFFFFF" }],
  ["buffalobulls", { accent: "#FFFFFF" }],
  ["fresnostatebulldogs", { accent: "#FFFFFF" }],
  ["kentuckywildcats", { gradient: "#0033A0", accent: "#FFFFFF" }],
  ["louisianaragincajuns", { gradient: "#CE181E", accent: "#FFFFFF" }],
  ["marshallthunderingherd", { accent: "#FFFFFF" }],
  ["oklahomasooners", { accent: "#FFFFFF" }],
  ["olemissrebels", { accent: "#006BA6" }],
  ["samhoustonbearkats", { accent: "#FFFFFF" }],
  ["southcarolinagamecocks", { gradient: "#73000A", accent: "#FFFFFF" }],
  ["texaslonghorns", { accent: "#FFFFFF" }],
  ["texasamaggies", { accent: "#FFFFFF" }],
  ["toledorockets", { accent: "#FFDA00" }],
  ["uconnhuskies", { accent: "#FFFFFF" }],
  ["umassminutemen", { accent: "#B1B3B3" }],
  ["westernkentuckyhilltoppers", { gradient: "#1E1E1E", accent: "#C60C30" }],
]);

export function schoolHeroSecondaryColor(school, mascot) {
  const palette = getTeamPalette(school, mascot);
  if (palette) return palette.secondary;
  // Keep the existing display for schools absent from the verified catalog.
  const key = schoolIdentityKey(school, mascot);
  return Object.hasOwn(olderSecondaryColors, key) ? olderSecondaryColors[key] : null;
}

const LIGHT_GRADIENT_MIN = 0.25;
const DARK_ACCENT_MAX = 0.15;

export function schoolHeroColors(school, mascot) {
  const { primary = null, secondary = schoolHeroSecondaryColor(school, mascot), tertiary } =
    getTeamPalette(school, mascot) ?? {};
  const override = heroOverrides.get(schoolIdentityKey(school, mascot));
  if (override) return { gradient: override.gradient ?? primary, accent: override.accent };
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
