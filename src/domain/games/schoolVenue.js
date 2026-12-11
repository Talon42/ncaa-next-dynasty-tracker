import stadiumNames from "./schoolStadiumNames.json" with { type: "json" };

const normalize = (value) => String(value ?? "").normalize("NFKD")
  .replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const stadiumsBySchool = new Map(Object.entries(stadiumNames).map(([school, stadium]) => [normalize(school), stadium]));

// Never attach a contemporary venue to a custom school by numeric team ID.
export function schoolVenue(team, schoolName = team?.tdna) {
  const archived = String(team?.schoolProfile?.stadiumName ?? "").trim();
  if (archived) return { name: archived, reference: false };
  const name = stadiumsBySchool.get(normalize(schoolName));
  return name ? { name, reference: true } : null;
}
