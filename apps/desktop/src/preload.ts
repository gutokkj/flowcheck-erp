import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("flowcheck", {
  openDirectory: (directory: "data" | "logs") =>
    ipcRenderer.invoke("flowcheck:directory", directory),
});
