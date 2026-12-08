import { db, dynastySourceKey } from "../database/db";
import { MAX_SAVE_BYTES, SAVE_CHANGED_MESSAGE, selectSaveFilename } from "../../electron/dynastyFolder.js";

export const canSelectDynastyFolder = () => Boolean(window.dynastyImport || window.showDirectoryPicker);

export async function getDynastySource(dynastyId) {
  return (await db.settings.get(dynastySourceKey(dynastyId)))?.value ?? null;
}

// Opens a read-only folder picker and saves its local handle or desktop connection token.
export async function selectDynastySource(dynastyId) {
  const desktop = window.dynastyImport;
  let source;
  if (desktop) {
    const folder = await desktop.pickFolder();
    if (!folder) return null;
    source = { type: "desktop", ...folder };
  } else {
    const handle = await window.showDirectoryPicker({ id: "dynasty-save-folder", mode: "read" });
    source = { type: "browser", name: handle.name, handle };
  }
  await db.settings.put({ key: dynastySourceKey(dynastyId), value: source });
  return source;
}

async function readBrowserFolder(directory) {
  // Request directly from the click, before awaiting any database or file work.
  if ((await directory.requestPermission({ mode: "read" })) !== "granted") {
    throw new Error("Folder access was denied. Try Refresh Dynasty again or reconnect the folder in Dynasty Options.");
  }

  const files = new Map();
  for await (const [name, entry] of directory.entries()) {
    if (entry.kind === "file") files.set(name, entry);
  }
  const filename = selectSaveFilename([...files.keys()]);
  const before = await files.get(filename).getFile();
  if (!before.size || before.size > MAX_SAVE_BYTES) throw new Error("The dynasty save has an invalid size.");

  const buffer = await before.arrayBuffer();
  const after = await (await directory.getFileHandle(filename)).getFile();
  if (before.size !== after.size || before.lastModified !== after.lastModified) {
    throw new Error(SAVE_CHANGED_MESSAGE);
  }

  const first = new Uint8Array(buffer);
  const second = new Uint8Array(await after.arrayBuffer());
  if (!first.every((value, i) => value === second[i])) throw new Error(SAVE_CHANGED_MESSAGE);
  return buffer;
}

export async function readDynastySource(source) {
  if (source.type === "desktop" && window.dynastyImport) {
    const bytes = await window.dynastyImport.readFolder(source.token);
    return bytes.buffer;
  }
  if (source.type !== "browser" || !window.showDirectoryPicker) {
    throw new Error("Select the dynasty folder again in this app.");
  }

  try {
    return await readBrowserFolder(source.handle);
  } catch (error) {
    if (error.name === "NotFoundError") {
      throw new Error("The dynasty folder or save is missing. Check its location or select the folder again.");
    }
    if (error.name === "NotAllowedError" || error.name === "SecurityError") {
      throw new Error("Folder access is unavailable. Select the dynasty folder again.");
    }
    if (error.name === "NotReadableError") {
      throw new Error("The save may be locked or changing. Save in-game, close PCSX2, and try again.");
    }
    throw error;
  }
}

export function decodeDynastySource(buffer) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./decoder/dynastyImportWorker.js", import.meta.url), { type: "module" });
    const timeout = setTimeout(() => finish(new Error("Decoding timed out. Save in-game and try again.")), 60_000);

    function finish(error, result) {
      clearTimeout(timeout);
      worker.terminate();
      if (error) reject(error);
      else resolve(result);
    }

    worker.onmessage = ({ data }) => {
      if (data?.ok && data.result) finish(null, data.result);
      else finish(new Error(data?.error || "The dynasty save could not be decoded."));
    };
    worker.onerror = (event) => finish(new Error(event.message || "The dynasty decoder could not start."));
    worker.onmessageerror = () => finish(new Error("The dynasty decoder returned unreadable data."));
    try {
      worker.postMessage({ buffer }, [buffer]);
    } catch (error) {
      finish(error);
    }
  });
}
