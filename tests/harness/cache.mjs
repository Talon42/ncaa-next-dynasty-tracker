import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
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

export async function fingerprint() {
  const hash = createHash("sha256").update(JSON.stringify([process.version, process.platform, manifest]));
  // Feature code is re-executed by the selected downstream validator on every cache hit.
  // It does not derive archive snapshots, so presentation edits should not invalidate them.
  const roots = ["src/import", "src/database", "src/domain", "src/services", "src/utils", "public",
    "tests/harness", "tests/validators", "tests/fixtures"];
  const paths = (await Promise.all(roots.map(files))).flat()
    .concat("package.json", "package-lock.json", "vite.config.js", "electron/dynastyFolder.js").sort();
  const contents = await Promise.all(paths.map((path) => readFile(path)));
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
