import { calcTeamIdFromPgid } from "../../src/domain/players/playerRosterIds.js";
import {
  buildRecruitingCaliberCandidates,
  indexRecruitingCaliberCandidates,
  matchFreshmanRecruitingCaliber,
} from "../../src/domain/players/recruitingCaliber.js";
import { decodeFixture, manifest, readFixtures } from "./fixtures.mjs";
import { withApplication } from "./node-runtime.mjs";
import { timed } from "./report.mjs";
import { readSource } from "../validators/source.mjs";

const normalizeName = (value) => String(value ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/[^a-z0-9]/g, "");
const validTeam = (value) => value != null && String(value).trim() !== ""
  && Number.isInteger(Number(value)) && Number(value) >= 0 && Number(value) < 511;

export async function testRecruitingCaliberRollover(report) {
  const entries = manifest.researchFiles.filter((entry) =>
    ["14_recruitingcomplete", "15_newpreseason"].includes(entry.name));
  const fixtures = await readFixtures(entries);
  const [recruitingFixture, rosterFixture] = fixtures;
  const ms = report.step({ scenario: "recruiting caliber on real freshman rollover", fixtures: entries.map((entry) => entry.name) });
  await timed(ms, "sourceDecodeAndIdentityPersistence", async () => withApplication(async (app) => {
    const dynastyId = await app.createDynasty({ name: "Recruit caliber rollover validation", startYear: 2025 });
    const recruitingSource = readSource(decodeFixture(app, recruitingFixture));
    const rosterSource = readSource(decodeFixture(app, rosterFixture));
    const rosterPrlu = new Map(rosterSource.PRLU.map((row) => [Number(row.LUVL), Number(row.LURT)]));
    report.equal("RECR-06", { scenario: "legacy Overall PRLU boundaries from real roster save" },
      [22, 30, 36, 44].map((raw) => rosterPrlu.get(raw)), [62, 70, 76, 84]);
    const commitments = new Map(recruitingSource.RCPR.map((row) => [Number(row.PRID), row]));
    const eligibleSource = recruitingSource.RCPT.filter((row) => {
      const teamId = Number(commitments.get(Number(row.PRID))?.PTCM);
      const stars = Number(row.RCCB);
      return Number(row.PRID) < 21000 && validTeam(teamId)
        && Number.isInteger(stars) && stars >= 1 && stars <= 5
        && normalizeName(row.PFNA) && normalizeName(row.PLNA) && String(row.RCHD ?? "").trim();
    });
    const eligibleByPrid = new Map(eligibleSource.map((row) => [Number(row.PRID), row]));
    const offseasonRows = eligibleSource.map((row) => ({
      seasonYear: 2026,
      prid: Number(row.PRID),
      firstName: row.PFNA,
      lastName: row.PLNA,
      hometownId: row.RCHD,
      position: Number(row.PPOS),
      committedTeamId: commitments.get(Number(row.PRID)).PTCM,
      stars: Number(row.RCCB),
      transfer: false,
    }));
    const candidateIndex = indexRecruitingCaliberCandidates(buildRecruitingCaliberCandidates([], offseasonRows));
    const freshmen = rosterSource.PLAY.filter((row) => Number(row.PYER) === 0 && row.PTYP !== "1" && row.PTYP !== "3");
    const matches = [];
    let unmatched = 0;
    let ambiguous = 0;
    let positionMatches = 0;
    let identityMismatches = 0;
    for (const player of freshmen) {
      const match = matchFreshmanRecruitingCaliber({
        firstName: player.FirstName,
        lastName: player.LastName,
        hometownId: player.RCHD,
        tgid: calcTeamIdFromPgid(player.PGID),
        position: Number(player.PPOS),
        classYear: 2027,
      }, candidateIndex);
      if (match.status === "unmatched") continue;
      if (match.status === "ambiguous") {
        ambiguous += 1;
        continue;
      }
      const candidate = match.candidate;
      const source = eligibleByPrid.get(candidate.prid);
      if (!source || normalizeName(source.PFNA) !== normalizeName(player.FirstName)
        || normalizeName(source.PLNA) !== normalizeName(player.LastName)
        || String(source.RCHD).trim() !== String(player.RCHD).trim()
        || Number(commitments.get(candidate.prid)?.PTCM) !== Number(calcTeamIdFromPgid(player.PGID))) {
        identityMismatches += 1;
        continue;
      }
      if (match.positionMatched) positionMatches += 1;
      matches.push({ player, candidate, source });
    }
    const matchedRecruitIds = new Set(matches.map(({ candidate }) => candidate.prid));
    unmatched = eligibleSource.length - matchedRecruitIds.size - ambiguous;
    report.equal("RECR-06", { scenario: "source identity corroboration" }, identityMismatches, 0);
    report.equal("RECR-06", { scenario: "real freshman recruit match population", fixture: rosterFixture.name },
      [eligibleSource.length, matchedRecruitIds.size, unmatched, ambiguous, positionMatches],
      [3681, 2727, 954, 0, 2408]);
    report.note("RECR-06", { fixture: `${recruitingFixture.name} -> ${rosterFixture.name}`, classYear: 2027 }, {
      matched: matchedRecruitIds.size, unmatched, ambiguous, positionMatched: positionMatches,
      positionChanged: matchedRecruitIds.size - positionMatches,
      eligibleFreshmanRecruitRecords: eligibleSource.length, freshmanPlayRows: freshmen.length,
    });

    const anchor = matches.find(({ source, candidate }) => Number(source.RCCB) === candidate.stars);
    report.check("RECR-06", { scenario: "career persistence anchor" }, Boolean(anchor), {
      expected: "at least one real RCPT matched player",
    });
    if (!anchor) return;

    const { player, candidate } = anchor;
    const pgid = String(player.PGID);
    const playerUid = `rollover-${pgid}`;
    const firstSeason = {
      dynastyId, seasonYear: 2027, pgid, playerUid,
      tgid: String(calcTeamIdFromPgid(pgid)), position: Number(player.PPOS), classYear: 0,
      overall: Number(player.POVR), povr: rosterPrlu.get(Number(player.POVR)),
    };
    await app.db.playerIdentities.put({
      dynastyId, playerUid, firstName: player.FirstName, lastName: player.LastName,
      hometown: String(player.RCHD),
    });
    await app.db.playerSeasonStats.put(firstSeason);
    await app.db.offseasonRecruits.put({
      dynastyId, seasonYear: candidate.seasonYear, prid: candidate.prid,
      firstName: candidate.firstName, lastName: candidate.lastName,
      hometownId: candidate.hometownId, position: candidate.position,
      committedTeamId: candidate.committedTeamId, stars: candidate.stars, transfer: false,
    });
    await app.reconcilePlayerRecruitingCaliber({ dynastyId, playerUids: [playerUid] });
    const identity = await app.db.playerIdentities.get([dynastyId, playerUid]);
    report.equal("RECR-06", { scenario: "real RCPT caliber persisted on playerUid" },
      [identity?.recruitingCaliberStars, identity?.recruitingCaliberSource, identity?.recruitingClassYear,
        identity?.recruitingSourceSeasonYear, identity?.recruitingSourcePrid],
      [Number(anchor.source.RCCB), "rcpt", 2027, 2026, candidate.prid]);

    const movedPgid = String(12 * 85 + (Number(pgid) % 85));
    await app.db.playerSeasonStats.put({
      ...firstSeason, seasonYear: 2028, pgid: movedPgid, tgid: "12", classYear: 1,
      position: (Number(firstSeason.position) + 1) % 21, overall: 49,
    });
    await app.db.offseasonRecruits.put({
      dynastyId, seasonYear: 2026, prid: 21077, firstName: identity.firstName, lastName: identity.lastName,
      hometownId: Number(identity.hometown), position: firstSeason.position, stars: 5,
      committedTeamId: "12", transfer: true,
    });
    await app.reconcilePlayerRecruitingCaliber({ dynastyId, playerUids: [playerUid] });
    const persisted = await app.db.playerIdentities.get([dynastyId, playerUid]);
    report.equal("RECR-06", { scenario: "caliber persists through later season and transfer" },
      [persisted.recruitingCaliberStars, persisted.recruitingCaliberSource, persisted.recruitingClassYear,
        persisted.recruitingSourcePrid],
      [identity.recruitingCaliberStars, "rcpt", 2027, candidate.prid]);

    const legacyPlayer = rosterSource.PLAY.find((row) => String(row.PGID) !== pgid
      && Number(row.PYER) === 0 && rosterPrlu.has(Number(row.POVR)));
    report.check("RECR-06", { scenario: "legacy decoded-only player source" }, Boolean(legacyPlayer), {
      expected: "a roster player with a PRLU-decoded Overall",
    });
    if (legacyPlayer) {
      const legacyUid = `legacy-${legacyPlayer.PGID}`;
      const legacyRaw = Number(legacyPlayer.POVR);
      await app.db.playerIdentities.put({
        dynastyId, playerUid: legacyUid, firstName: legacyPlayer.FirstName,
        lastName: legacyPlayer.LastName, hometown: String(legacyPlayer.RCHD),
      });
      const legacySeason = {
        dynastyId, playerUid: legacyUid, seasonYear: 2027, pgid: String(legacyPlayer.PGID),
        tgid: String(calcTeamIdFromPgid(legacyPlayer.PGID)), position: Number(legacyPlayer.PPOS),
        classYear: 0, povr: rosterPrlu.get(legacyRaw),
      };
      await app.db.playerSeasonStats.bulkPut([
        legacySeason,
        { ...legacySeason, seasonYear: 2030, classYear: 3, overall: 44, povr: 84 },
      ]);
      const persistedLegacySeason = await app.db.playerSeasonStats.get([
        dynastyId, 2027, String(legacyPlayer.PGID),
      ]);
      report.check("RECR-06", { scenario: "legacy row lacks raw Overall" },
        Boolean(persistedLegacySeason) && !Object.hasOwn(persistedLegacySeason, "overall"), {
          expected: "a persisted playerSeasonStats row with decoded POVR and no overall field",
        });
      await app.reconcilePlayerRecruitingCaliber({ dynastyId, playerUids: [legacyUid] });
      const legacyIdentity = await app.db.playerIdentities.get([dynastyId, legacyUid]);
      const expectedLegacyStars = 1 + [22, 30, 36, 44].filter((minimum) => legacyRaw >= minimum).length;
      report.equal("RECR-06", { scenario: "legacy profile caliber comes from earliest rating" },
        [legacyIdentity?.recruitingCaliberStars, legacyIdentity?.recruitingCaliberSource,
          legacyIdentity?.recruitingSourceSeasonYear],
        [expectedLegacyStars, "estimated", 2027]);
    }
  }));
}
