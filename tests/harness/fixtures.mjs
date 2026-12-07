import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

export const manifest = JSON.parse(await readFile(new URL("../fixtures/manifest.json", import.meta.url)));
export const sourceDir = resolve(process.env.DYNASTY_FIXTURES ?? ".regression/fixtures");
export const sha256 = (content) => createHash("sha256").update(content).digest("hex");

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
