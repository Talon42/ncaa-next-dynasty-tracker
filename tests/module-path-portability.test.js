import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join, relative } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

test("frontend module basenames can resolve unambiguously on Windows", () => {
  const root = fileURLToPath(new URL("../src/", import.meta.url));
  const byBasename = new Map();
  // Vite tries .js before .jsx for extensionless imports. On Windows,
  // SchoolAwards and schoolAwards also resolve to the same basename.
  for (const file of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!file.isFile() || !/\.(?:mjs|js|mts|ts|jsx|tsx)$/i.test(file.name)) continue;
    const path = relative(root, join(file.parentPath, file.name)).replaceAll("\\", "/");
    const key = path.slice(0, path.lastIndexOf(".")).toLowerCase();
    if (!byBasename.has(key)) byBasename.set(key, []);
    byBasename.get(key).push(path);
  }
  const conflicts = [...byBasename.values()].filter((paths) => paths.length > 1).map((paths) => paths.sort());
  assert.deepEqual(conflicts, [], "Rename ambiguous modules so Vite can resolve them the same way on Windows and Linux.");
});
