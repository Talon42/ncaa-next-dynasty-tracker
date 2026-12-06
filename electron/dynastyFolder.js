export const MAX_SAVE_BYTES = 32 * 1024 * 1024;
export const SAVE_CHANGED_MESSAGE = "The dynasty save changed while it was being read. Wait for PCSX2 to finish saving, then try again.";

export function selectSaveFilename(fileNames) {
  const candidates = fileNames.filter((name) => !name.includes(".") && !name.toLowerCase().startsWith("_pcsx2_"));
  if (candidates.length === 1) return candidates[0];
  if (candidates.length > 1) {
    throw new Error("This folder contains multiple extensionless files. Select the folder for a single PCSX2 dynasty save slot.");
  }
  throw new Error("No extensionless dynasty save was found. Select the individual save folder inside the PCSX2 folder memory card.");
}
