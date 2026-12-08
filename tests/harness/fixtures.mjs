import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const manifest = JSON.parse(await readFile(new URL("../fixtures/manifest.json", import.meta.url)));
const defaultSourceDir = fileURLToPath(new URL("../fixtures/saves/", import.meta.url));
export const sourceDir = process.env.DYNASTY_FIXTURES
  ? resolve(process.env.DYNASTY_FIXTURES)
  : defaultSourceDir;
export const sha256 = (content) => createHash("sha256").update(content).digest("hex");
const requiredRoles = ["timelineStart", "staleSave", "archiveSetup", "historicalRepair", "midRecruiting",
  "rollover", "browserSeason", "latest"];

function validateManifest() {
  const names = new Set();
  const roles = new Map();
  for (const entry of manifest.files) {
    if (!entry.name || names.has(entry.name)) throw new Error(`Fixture manifest has a missing or duplicate name: ${entry.name}`);
    names.add(entry.name);
    for (const role of entry.roles ?? []) {
      if (roles.has(role)) throw new Error(`Fixture role ${role} is assigned to both ${roles.get(role)} and ${entry.name}`);
      roles.set(role, entry.name);
    }
  }
  const missing = requiredRoles.filter((role) => !roles.has(role));
  if (missing.length) throw new Error(`Fixture manifest is missing required roles: ${missing.join(", ")}`);
}

validateManifest();

export function fixtureByRole(role) {
  const matches = manifest.files.filter((entry) => entry.roles?.includes(role));
  if (matches.length !== 1) throw new Error(`Fixture role ${role} must resolve exactly once; found ${matches.length}`);
  return matches[0];
}

export async function readFixtures(entries = manifest.files) {
  return Promise.all(entries.map(async (entry) => {
    let bytes;
    try {
      bytes = await readFile(resolve(sourceDir, entry.name));
    } catch (error) {
      throw new Error(`Fixture ${entry.name} unavailable in ${sourceDir}. See TESTING.md.`, { cause: error });
    }
    if (bytes.length !== entry.bytes || sha256(bytes) !== entry.sha256) {
      throw new Error(`Fixture ${entry.name} does not match its manifest in ${sourceDir}`);
    }
    return { ...entry, bytes };
  }));
}

export function decodeFixture(app, fixture) {
  return app.dynastySaveBytesToCsvFiles({ saveBytes: fixture.bytes, layout: app.layout });
}

export function importFixture(app, dynastyId, decoded, confirmDynastyImport = () => true) {
  return app.importSeasonBatch({
    dynastyId,
    files: decoded.files.map(({ name, type, text }) => new File([text], name, { type })),
    options: { dynastyProgress: { ...decoded.progress, deferred: decoded.deferred }, confirmDynastyImport },
  });
}
