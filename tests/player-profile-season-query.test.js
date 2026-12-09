import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import Dexie from "dexie";
import test from "node:test";
import { playerProfileSeasonQuery } from "../src/features/players/playerProfileSeasonQuery.js";

test("open player profile refreshes current-season stickers without changing historical counts", { timeout: 5000 }, async () => {
  const database = new Dexie(`player-profile-season-query-${Date.now()}-${Math.random()}`);
  database.version(1).stores({
    dynasties: "id",
    playerSeasonStats: "++id,[dynastyId+playerUid]",
    playerIdentities: "[dynastyId+playerUid]",
  });
  await database.open();

  const dynastyId = "dynasty-1";
  const playerUid = "player-1";
  await database.dynasties.put({ id: dynastyId, currentYear: 2025 });
  await database.playerIdentities.put({ dynastyId, playerUid, name: "Test Player" });
  await database.playerSeasonStats.bulkAdd([
    { dynastyId, playerUid, seasonYear: 2024, prideStickers: 11 },
    { dynastyId, playerUid, seasonYear: 2025, prideStickers: 2 },
    { dynastyId, playerUid, seasonYear: 2026, prideStickers: 3 },
  ]);

  const emissions = [];
  const waiters = [];
  const waitFor = (predicate) => {
    const existing = emissions.find(predicate);
    if (existing) return Promise.resolve(existing);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Timed out waiting for live profile data")), 3000);
      waiters.push({
        predicate,
        resolve: (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      });
    });
  };

  let subscription;
  try {
    subscription = playerProfileSeasonQuery(database, dynastyId, playerUid).subscribe({
      next: (snapshot) => {
        emissions.push(snapshot);
        for (let index = waiters.length - 1; index >= 0; index -= 1) {
          if (!waiters[index].predicate(snapshot)) continue;
          waiters[index].resolve(snapshot);
          waiters.splice(index, 1);
        }
      },
      error: (error) => {
        for (const waiter of waiters.splice(0)) waiter.reject(error);
      },
    });

    const initial = await waitFor((snapshot) => snapshot.currentSeasonYear === 2025);
    assert.equal(Math.max(...initial.seasonRows.map((row) => row.seasonYear)), 2026);
    assert.equal(initial.seasonRows.find((row) => row.seasonYear === 2024).prideStickers, 11);
    assert.equal(initial.seasonRows.find((row) => row.seasonYear === 2025).prideStickers, 2);

    await database.playerSeasonStats.where("[dynastyId+playerUid]")
      .equals([dynastyId, playerUid])
      .modify((row) => {
        if (row.seasonYear === 2025) row.prideStickers = 7;
      });
    const refreshed = await waitFor((snapshot) =>
      snapshot.currentSeasonYear === 2025
      && snapshot.seasonRows.find((row) => row.seasonYear === 2025)?.prideStickers === 7,
    );
    assert.equal(refreshed.seasonRows.find((row) => row.seasonYear === 2024).prideStickers, 11);

    await database.transaction("rw", database.dynasties, database.playerSeasonStats, async () => {
      await database.playerSeasonStats.where("[dynastyId+playerUid]")
        .equals([dynastyId, playerUid])
        .modify((row) => {
          if (row.seasonYear === 2026) row.prideStickers = 4;
        });
      await database.dynasties.update(dynastyId, { currentYear: 2026 });
    });
    const nextSeason = await waitFor((snapshot) => snapshot.currentSeasonYear === 2026);
    assert.equal(nextSeason.seasonRows.find((row) => row.seasonYear === 2024).prideStickers, 11);
    assert.equal(nextSeason.seasonRows.find((row) => row.seasonYear === 2025).prideStickers, 7);
    assert.equal(nextSeason.seasonRows.find((row) => row.seasonYear === 2026).prideStickers, 4);
  } finally {
    subscription?.unsubscribe();
    database.close();
    await database.delete();
  }
});
