import { liveQuery } from "dexie";

export function playerProfileSeasonQuery(db, dynastyId, playerUid) {
  return liveQuery(async () => {
    const [dynasty, seasonRows, identity] = await Promise.all([
      db.dynasties.get(dynastyId),
      db.playerSeasonStats.where({ dynastyId, playerUid }).toArray(),
      db.playerIdentities.get({ dynastyId, playerUid }),
    ]);
    const currentSeasonYear = Number(dynasty?.currentYear);

    return {
      currentSeasonYear: Number.isFinite(currentSeasonYear) ? currentSeasonYear : null,
      seasonRows,
      identity: identity ?? null,
    };
  });
}
