import { app, BrowserWindow, dialog, Menu, ipcMain } from "electron";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "./server.js";
import { readDynastyFolder, rememberDynastyFolder } from "./dynastyImportService.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_PORT = 5174;

function getPortableRoot() {
  if (!app.isPackaged) {
    return path.resolve(__dirname, "..");
  }
  return path.dirname(app.getPath("exe"));
}

function configurePortablePaths(portableRoot) {
  const dataRoot = path.join(portableRoot, "data");

  app.setPath("appData", dataRoot);
  app.setPath("userData", path.join(dataRoot, "userData"));
  app.setPath("sessionData", path.join(dataRoot, "sessionData"));
  app.setPath("cache", path.join(dataRoot, "cache"));
  app.setPath("logs", path.join(dataRoot, "logs"));
  app.setPath("crashDumps", path.join(dataRoot, "crashDumps"));
}

let server;

async function createMainWindow() {
  const distRoot = path.resolve(__dirname, "..", "dist-electron");
  const result = await createServer({ root: distRoot, port: LOCAL_PORT });
  server = result.server;

  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, "preload.cjs"),
    },
  });

  win.once("ready-to-show", () => {
    win.show();
  });

  win.maximize();

  await win.loadURL(result.url);
}

const portableRoot = getPortableRoot();
configurePortablePaths(portableRoot);

function requireTrackerWindow(event) {
  const frame = event.senderFrame;
  if (!frame || frame.parent || new URL(frame.url).origin !== "http://127.0.0.1:" + LOCAL_PORT) {
    throw new Error("Dynasty folders are available only from the tracker window.");
  }
}

ipcMain.handle("dynasty:pickFolder", async (event) => {
  requireTrackerWindow(event);
  const res = await dialog.showOpenDialog(BrowserWindow.fromWebContents(event.sender), {
    properties: ["openDirectory"],
    title: "Select Dynasty Folder",
  });
  if (res.canceled) return null;
  return rememberDynastyFolder(app.getPath("userData"), res.filePaths[0]);
});

ipcMain.handle("dynasty:readFolder", async (event, token) => {
  requireTrackerWindow(event);
  return readDynastyFolder(app.getPath("userData"), token);
});

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  try {
    await createMainWindow();
  } catch (error) {
    dialog.showErrorBox(
      "Dynasty Tracker failed to start",
      `Could not start the local server on port ${LOCAL_PORT}.\n\n${error?.message ?? error}`
    );
    app.quit();
    return;
  }

  app.on("activate", async () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      await createMainWindow();
    }
  });
});

app.on("window-all-closed", () => {
  app.quit();
});

app.on("before-quit", () => {
  if (server) {
    server.close();
  }
});
