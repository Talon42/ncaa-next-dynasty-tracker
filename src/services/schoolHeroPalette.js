import secondaryColors from "./athleticSecondaryColors.json" with { type: "json" };

function nameKey(value) {
  return String(value ?? "").toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
}

export function schoolHeroSecondaryColor(school, mascot) {
  // Match the whole identity: a short name such as Miami or Oregon can be ambiguous.
  const key = nameKey([school, mascot].filter(Boolean).join(" "));
  return Object.hasOwn(secondaryColors, key) ? secondaryColors[key] : null;
}

export function schoolHeroPalette(school, mascot, primary) {
  const secondary = schoolHeroSecondaryColor(school, mascot);
  const color = secondary === "#FFFFFF"
    ? (/^#[0-9a-f]{6}$/i.test(primary ?? "") ? primary.toUpperCase() : null)
    : secondary;
  if (!color) return null;
  const [r, g, b] = [1, 3, 5].map((offset) => {
    const c = Number.parseInt(color.slice(offset, offset + 2), 16) / 255;
    return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
  });
  // Use a light backing for low-luminance secondary colors, not a different ink color.
  return { color, lightBacking: r * .2126 + g * .7152 + b * .0722 < .19 };
}
