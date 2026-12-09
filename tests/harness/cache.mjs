import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import { deserialize, serialize } from "node:v8";
import { manifest } from "./fixtures.mjs";

const cacheDir = resolve(".regression/cache");
const cachePath = join(cacheDir, "validated.v8");

async function files(path) {
  const entries = await readdir(path, { withFileTypes: true });
  const result = await Promise.all(entries.filter((entry) => !entry.name.startsWith(".")).map((entry) => {
    const name = join(path, entry.name);
    if (entry.isSymbolicLink()) throw new Error("Cannot fingerprint linked regression input: " + name);
    return entry.isDirectory() ? files(name) : [name];
  }));
  return result.flat();
}

export async function cacheFingerprintPaths(root = process.cwd()) {
  // Feature interaction, selection, reporting and native migration checks do not produce archive checkpoints.
  const roots = ["src/import", "src/database", "src/domain", "src/services", "src/utils", "public",
    "tests/validators", "tests/fixtures"];
  const archiveHarness = ["tests/harness/fixtures.mjs", "tests/harness/node-runtime.mjs",
    "tests/harness/application.js", "tests/harness/replay.mjs", "tests/harness/recovery.mjs",
    "tests/harness/recruitRatings.mjs", "tests/harness/recruitingCaliber.mjs", "tests/harness/cache.mjs", "tests/harness/run.mjs"];
  const nested = (await Promise.all(roots.map((path) => files(resolve(root, path))))).flat()
    .map((path) => relative(root, path).replaceAll("\\", "/"));
  return [...new Set([...nested, ...archiveHarness, "package.json", "package-lock.json"])].sort();
}

export async function fingerprint(root = process.cwd()) {
  const hash = createHash("sha256").update(JSON.stringify([process.version, process.platform, manifest]));
  // Fingerprint only inputs that can change freshly validated archive checkpoints.
  const paths = await cacheFingerprintPaths(root);
  const contents = await Promise.all(paths.map((path) => readFile(resolve(root, path))));
  for (const [index, path] of paths.entries()) {
    hash.update(path + "\0" + contents[index].length + "\0").update(contents[index]);
  }
  return hash.digest("hex");
}

export async function loadValidated(key) {
  try {
    const { fingerprint: cached, checkpoints } = deserialize(await readFile(cachePath));
    return cached === key ? checkpoints : null;
  } catch (error) {
    if (error.code === "ENOENT" || /deserialize/i.test(error.message)) return null;
    throw error;
  }
}

export async function clearValidated() {
  await rm(cachePath, { force: true });
}

export async function saveValidated(key, checkpoints) {
  await mkdir(cacheDir, { recursive: true });
  const pending = join(cacheDir, "validated-" + process.pid + ".tmp");
  try {
    await writeFile(pending, serialize({ fingerprint: key, checkpoints }));
    await rename(pending, cachePath);
  } finally {
    await rm(pending, { force: true });
  }
}
