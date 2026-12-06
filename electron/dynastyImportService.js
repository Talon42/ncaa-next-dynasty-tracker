import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { MAX_SAVE_BYTES, SAVE_CHANGED_MESSAGE, selectSaveFilename } from "./dynastyFolder.js";

function sourcePath(storageDir, token) {
  if (typeof token !== "string" || !/^[0-9a-f-]{36}$/.test(token)) {
    throw new Error("Select the dynasty folder again.");
  }
  return path.join(storageDir, "dynasty-sources", token);
}

export async function rememberDynastyFolder(storageDir, folder) {
  const token = randomUUID();
  const config = sourcePath(storageDir, token);
  await fs.mkdir(path.dirname(config), { recursive: true });
  await fs.writeFile(config, folder, { flag: "wx" });
  return { token, name: path.basename(folder) };
}

export async function readDynastyFolder(storageDir, token) {
  let folder;
  try {
    folder = await fs.readFile(sourcePath(storageDir, token), "utf8");
  } catch {
    throw new Error("The saved folder connection is unavailable. Select the dynasty folder again.");
  }

  try {
    const entries = await fs.readdir(folder, { withFileTypes: true });
    const filename = selectSaveFilename(entries.filter((entry) => entry.isFile()).map((entry) => entry.name));
    const savePath = path.join(folder, filename);
    const before = await fs.stat(savePath);
    if (!before.size || before.size > MAX_SAVE_BYTES) {
      throw new Error("The dynasty save has an invalid size.");
    }

    const first = await fs.readFile(savePath);
    const second = await fs.readFile(savePath);
    const after = await fs.stat(savePath);
    if (
      before.size !== first.length ||
      before.size !== after.size ||
      before.mtimeMs !== after.mtimeMs ||
      before.ctimeMs !== after.ctimeMs ||
      before.ino !== after.ino ||
      !first.equals(second)
    ) {
      throw new Error(SAVE_CHANGED_MESSAGE);
    }
    return Uint8Array.from(first);
  } catch (error) {
    if (["EACCES", "EPERM", "EBUSY"].includes(error.code)) {
      throw new Error("The save is locked or inaccessible. Save in-game, close PCSX2, and try again.");
    }
    if (["ENOENT", "ENOTDIR"].includes(error.code)) {
      throw new Error("The dynasty folder or save is missing. Check its location or select the folder again.");
    }
    throw error;
  }
}
