import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  session,
  shell,
  utilityProcess,
} from "electron";
import type { UtilityProcess } from "electron";
import { randomBytes } from "node:crypto";
import { mkdirSync, realpathSync } from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { openStorage } from "../../../packages/storage-local/src/index";

const testing = process.env.FLOWCHECK_ENV === "TEST";
const environment = testing ? "TEST" : app.isPackaged ? "HML" : "DEV";
let window: BrowserWindow | undefined;
let worker: UtilityProcess | undefined;
let stopping = false;
let origin = "";
const token = randomBytes(32).toString("hex");

function resolveDataRoot() {
  if (testing && !process.env.FLOWCHECK_TEST_ROOT)
    throw new Error("Diretório TEST ausente.");
  return openStorage(environment, process.env.FLOWCHECK_TEST_ROOT).root;
}

async function startDesktop(dataRoot: string) {
  await app.whenReady();
  const api = utilityProcess.fork(path.join(__dirname, "worker.cjs"), [], {
    serviceName: "FlowCheck API",
  });
  worker = api;
  api.on("exit", () => {
    worker = undefined;
    if (!stopping && origin) {
      origin = "";
      window?.destroy();
      dialog.showErrorBox(
        "FlowCheck",
        "A API local foi encerrada. Reabra o aplicativo.",
      );
      app.quit();
    }
  });
  const port = await new Promise<number>((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error("A API local demorou para responder.")),
      30000,
    );
    const failed = () => {
      clearTimeout(timeout);
      reject(new Error("Falha ao iniciar o banco ou a API local."));
    };
    api.once("exit", failed);
    api.once("message", (message) => {
      clearTimeout(timeout);
      api.off("exit", failed);
      if (
        message.type === "ready" &&
        Number.isInteger(message.port) &&
        message.port > 0 &&
        message.port <= 65535
      )
        resolve(message.port);
      else reject(new Error(message.reason || "Falha na inicialização."));
    });
    api.postMessage({
      type: "start",
      options: {
        environment,
        token,
        webRoot: path.join(app.getAppPath(), "apps/web/dist"),
        testRoot: testing ? dataRoot : undefined,
      },
    });
  });
  origin = "http://127.0.0.1:" + port;
  const isolated = session.fromPartition("flowcheck-" + environment);
  isolated.setPermissionRequestHandler((_webContents, _permission, callback) =>
    callback(false),
  );
  isolated.webRequest.onBeforeRequest((details, callback) =>
    callback({ cancel: new URL(details.url).origin !== origin }),
  );
  isolated.webRequest.onBeforeSendHeaders((details, callback) => {
    const url = new URL(details.url);
    if (
      window &&
      details.webContentsId === window.webContents.id &&
      url.origin === origin &&
      url.pathname.startsWith("/api/")
    ) {
      details.requestHeaders.Authorization = "Bearer " + token;
    }
    callback({ requestHeaders: details.requestHeaders });
  });
  window = new BrowserWindow({
    width: 1260,
    height: 850,
    minWidth: 680,
    minHeight: 480,
    show: false,
    autoHideMenuBar: true,
    title: "FlowCheck",
    backgroundColor: "#F8FAFC",
    webPreferences: {
      session: isolated,
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, "preload.cjs"),
    },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event, url) => {
    if (new URL(url).origin !== origin) event.preventDefault();
  });
  ipcMain.handle("flowcheck:directory", async (event, directory: unknown) => {
    if (
      event.sender !== window?.webContents ||
      event.senderFrame !== event.sender.mainFrame ||
      new URL(event.senderFrame.url).origin !== origin ||
      (directory !== "logs" && directory !== "data")
    ) {
      throw new Error("Operação indisponível.");
    }
    const target =
      directory === "logs" ? path.join(dataRoot, "logs") : dataRoot;
    if (realpathSync.native(target).toLowerCase() !== target.toLowerCase())
      throw new Error("Diretório inválido.");
    if (await shell.openPath(target))
      throw new Error("Falha ao abrir diretório.");
  });
  window.once("ready-to-show", () => window?.show());
  await window.loadURL(origin);
}

function launch() {
  const squirrel = process.argv[1];
  if (
    [
      "--squirrel-install",
      "--squirrel-updated",
      "--squirrel-uninstall",
      "--squirrel-obsolete",
    ].includes(squirrel)
  ) {
    if (squirrel === "--squirrel-obsolete") return app.quit();
    const update = path.resolve(
      path.dirname(process.execPath),
      "..",
      "Update.exe",
    );
    execFile(
      update,
      [
        squirrel === "--squirrel-uninstall"
          ? "--removeShortcut"
          : "--createShortcut",
        path.basename(process.execPath),
      ],
      { windowsHide: true },
      () => app.quit(),
    );
    return;
  }
  const dataRoot = resolveDataRoot();
  const profile = path.join(dataRoot, "config", "electron");
  mkdirSync(profile, { recursive: true });
  if (realpathSync.native(profile).toLowerCase() !== profile.toLowerCase())
    throw new Error("Perfil redirecionado.");
  app.setPath("userData", profile);
  if (!app.requestSingleInstanceLock()) return app.quit();
  app.on("second-instance", () => {
    window?.restore();
    window?.focus();
  });
  app.on("window-all-closed", () => app.quit());
  app.on("before-quit", (event) => {
    if (!worker || stopping) return;
    event.preventDefault();
    stopping = true;
    const api = worker;
    const timer = setTimeout(() => api.kill(), 4000);
    api.once("exit", () => {
      clearTimeout(timer);
      app.quit();
    });
    api.postMessage({ type: "stop" });
  });
  startDesktop(dataRoot).catch((error) => {
    dialog.showErrorBox(
      "Falha na inicialização",
      error instanceof Error ? error.message : "Falha na inicialização.",
    );
    app.quit();
  });
}
try {
  launch();
} catch {
  dialog.showErrorBox("FlowCheck", "Diretório de configuração indisponível.");
  app.quit();
}

