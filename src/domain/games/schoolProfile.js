const clean = (value) => String(value ?? "").trim();
const positive = (value) => Number.isInteger(value) && value > 0 ? value : null;
export const prestigeStars = (value) => Number.isInteger(value) && value >= 1 && value <= 6 ? value : null;

// The game's TEAM.SGID joins STAD.SGID. TEAM.TMAA and STAD.STDR are the
// saved game values, not estimates from attendance capacity or standings.
export function buildSchoolProfiles(teams, stadiums = []) {
  const venues = new Map();
  for (const stadium of stadiums) {
    const id = stadium.SGID;
    venues.set(id, venues.has(id) ? null : stadium);
  }
  return Object.fromEntries(teams.flatMap((team) => {
    if (!Number.isInteger(team.TGID) || team.TGID < 0 || team.TGID >= 511) return [];
    const stadium = venues.get(team.SGID);
    const schoolProfile = {
      stadiumName: clean(stadium?.SNAM),
      city: clean(stadium?.SCIT),
      state: clean(stadium?.SSTA),
      stadiumRank: positive(stadium?.STDR),
      averageAttendance: positive(team.TMAA),
      academicPrestige: prestigeStars(team.TMAR),
    };
    return Object.values(schoolProfile).some(Boolean) ? [[String(team.TGID), schoolProfile]] : [];
  }));
}
