const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("dynastyImport", {
  pickFolder: () => ipcRenderer.invoke("dynasty:pickFolder"),
  readFolder: (token) => ipcRenderer.invoke("dynasty:readFolder", token),
});
