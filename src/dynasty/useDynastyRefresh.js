import { useEffect, useState } from "react";
import { importSeasonBatch } from "../import/csvImport";
import {
  canSelectDynastyFolder,
  decodeDynastySource,
  getDynastySource,
  readDynastySource,
  selectDynastySource,
} from "../import/dynastySource";

export const FOLDER_ACCESS_REQUIRED = "Folder access requires the desktop app or a supported browser such as Chrome or Edge on HTTPS or localhost.";

export default function useDynastyRefresh({
  activeId, activeDynasty, clearingStorage, refresh, setImportRevision,
}) {
  const [dynastySource, setDynastySource] = useState(null);
  const [dynastyRefresh, setDynastyRefresh] = useState(null);
  const [selectingFolder, setSelectingFolder] = useState(false);
  const [folderError, setFolderError] = useState("");

  const activeSource = dynastySource?.dynastyId === activeId ? dynastySource : null;
  const folderAccessSupported = canSelectDynastyFolder();

  useEffect(() => {
    if (!activeId || clearingStorage) return;
    let active = true;
    // Load the saved handle before a refresh click so permission renewal can start in that gesture.
    getDynastySource(activeId)
      .then((source) => {
        if (active) setDynastySource({ dynastyId: activeId, source });
      })
      .catch((error) => {
        if (active) setDynastySource({ dynastyId: activeId, error: error.message || String(error) });
      });
    return () => {
      active = false;
    };
  }, [activeId, clearingStorage]);

  async function changeDynastyFolder() {
    setSelectingFolder(true);
    setFolderError("");
    try {
      const source = await selectDynastySource(activeId);
      if (source) setDynastySource({ dynastyId: activeId, source });
    } catch (error) {
      if (error.name !== "AbortError") setFolderError(error.message || String(error));
    } finally {
      setSelectingFolder(false);
    }
  }

  async function refreshDynasty() {
    if (!activeDynasty || dynastyRefresh) return;
    try {
      if (!folderAccessSupported) {
        throw new Error(FOLDER_ACCESS_REQUIRED);
      }
      if (activeSource?.error) throw new Error(activeSource.error);
      const source = activeSource?.source;
      if (!source) throw new Error("Select this dynasty’s save folder in Dynasty Options.");

      setDynastyRefresh({ status: "Reading the saved dynasty..." });
      const buffer = await readDynastySource(source);
      setDynastyRefresh({ status: "Decoding the save and checking the season..." });
      const { files, progress, deferred } = await decodeDynastySource(buffer);
      setDynastyRefresh({ status: "Checking the save against the archive..." });
      const result = await importSeasonBatch({
        dynastyId: activeId,
        files: files?.map(({ name, type, text }) => new File([text], name, { type })),
        options: {
          dynastyProgress: { ...progress, deferred },
          confirmDynastyImport: (preview) => new Promise((resolve) => {
            setDynastyRefresh({
              preview,
              resolve: (confirmed) => {
                if (confirmed) setDynastyRefresh({ status: "Updating the archive..." });
                resolve(confirmed);
              },
            });
          }),
        },
      });
      if (result.cancelled) {
        setDynastyRefresh(null);
        return;
      }
      setDynastyRefresh({ status: "Refreshing the tracker..." });
      await refresh();
      setImportRevision((revision) => revision + 1);
      setDynastyRefresh(null);
    } catch (error) {
      setDynastyRefresh({ error: error.message || String(error) });
    }
  }

  return {
    activeSource, folderAccessSupported, dynastyRefresh, setDynastyRefresh,
    selectingFolder, folderError, setFolderError, changeDynastyFolder, refreshDynasty,
  };
}
