export function actualSeasonYear(value) {
  if (value == null || String(value).trim() === "") return null;
  const year = Number(value);
  return Number.isInteger(year) && year > 0 ? year : null;
}

export function actualSeasonLabel(value) {
  return actualSeasonYear(value) == null ? null : String(value).trim();
}

export function uniqueActualSeasonYears(values = []) {
  return Array.from(new Set(values.map(actualSeasonYear).filter((year) => year != null)))
    .sort((a, b) => a - b);
}

export function compactSeasonRange(years = []) {
  if (!years.length) return null;
  const ranges = [];
  let start = years[0];
  let end = start;

  for (const year of years.slice(1)) {
    if (year === end + 1) {
      end = year;
      continue;
    }
    ranges.push(start === end ? String(start) : `${start}\u2013${end}`);
    start = year;
    end = year;
  }

  ranges.push(start === end ? String(start) : `${start}\u2013${end}`);
  return ranges.join(", ");
}
