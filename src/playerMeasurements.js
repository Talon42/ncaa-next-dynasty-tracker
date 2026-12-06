export function decodeWeight(encoded) {
  return Number.isFinite(encoded) ? encoded + 160 : null;
}

export function formatHeight(value) {
  const inches = Number(value);
  if (!Number.isFinite(inches) || inches <= 0) return "";
  const total = Math.round(inches);
  const feet = Math.floor(total / 12);
  const rem = total % 12;
  if (feet <= 0) return "";
  return `${feet}'${rem}"`;
}

export function formatWeight(value) {
  const pounds = Number(value);
  if (!Number.isFinite(pounds) || pounds <= 0) return "";
  return `${Math.round(pounds)} lbs`;
}
