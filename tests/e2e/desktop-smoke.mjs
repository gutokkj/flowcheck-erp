import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import path from "node:path";
import { _electron as electron } from "@playwright/test";
import server from "../../dist/server.cjs";

const executablePath = path.resolve("out/FlowCheck-win32-x64/FlowCheck.exe");

test(
  "executável x64 serve a web local e conserva o registro após reinício",
  { timeout: 95000 },
  async () => {
    assert.ok(
      existsSync(executablePath),
      "Empacote o FlowCheck antes de executar este teste.",
    );
    const testRoot = server.createTestRoot();
    const environment = {
      ...process.env,
      FLOWCHECK_ENV: "TEST",
      FLOWCHECK_TEST_ROOT: testRoot,
    };
    for (const key of Object.keys(environment)) {
      if (key.toLowerCase() === "path") delete environment[key];
    }
    environment.Path = path.join(process.env.SystemRoot, "System32");
    delete environment.NODE_PATH;
    delete environment.NODE_OPTIONS;
    delete environment.ELECTRON_RUN_AS_NODE;
    let stored;
    for (const first of [true, false]) {
      const desktop = await electron.launch({
        executablePath: first
          ? path.resolve("artefatos/0.1.0/FlowCheck-win32-x64/FlowCheck.exe")
          : executablePath,
        env: environment,
        timeout: 25000,
      });
      let port;
      let childPid;
      try {
        const window = await desktop.firstWindow({ timeout: 20000 });
        await window.waitForLoadState("domcontentloaded");
        await window
          .getByText("Diagnóstico", { exact: false })
          .first()
          .waitFor();
        const info = await window.evaluate(async () => {
          const response = await fetch("/api/v1/diagnostics");
          if (!response.ok) throw Error("Diagnóstico indisponível");
          return response.json();
        });
        assert.equal(info.environment, "TEST");
        assert.equal(info.version, first ? "0.1.0" : "0.1.1");
        assert.equal(info.dataRoot.toLowerCase(), testRoot.toLowerCase());
        assert.ok(
          info.electronVersion && info.sqliteVersion && info.lastMigration,
        );
        assert.equal(info.databaseStatus, "íntegro");
        port = info.port;
        const denied = await fetch(
          "http://127.0.0.1:" + port + "/api/v1/diagnostics",
        );
        assert.ok([401, 403].includes(denied.status));
        childPid = await desktop.evaluate(
          ({ app }) =>
            app.getAppMetrics().find((m) => m.name === "FlowCheck API")?.pid,
        );
        assert.ok(childPid, "Processo utilitário identificado");
        if (first) {
          stored = await window.evaluate(async () => {
            const r = await fetch("/api/v1/persistence", { method: "POST" });
            if (!r.ok) throw Error("Falha na gravação");
            return r.json();
          });
          assert.ok(stored.id);
        } else {
          assert.deepEqual(info.lastProbe, stored);
          assert.ok(
            existsSync(path.join(testRoot, "config", "installation.json")),
          );
          console.log("Registro legado preservado:", JSON.stringify(stored));
        }
      } finally {
        await desktop.close();
      }
      await assert.rejects(
        fetch("http://127.0.0.1:" + port + "/api/v1/health"),
      );
      for (let i = 0; i < 20; i++) {
        try {
          process.kill(childPid, 0);
        } catch {
          break;
        }
        await delay(100);
      }
      assert.throws(() => process.kill(childPid, 0), { code: "ESRCH" });
    }
  },
);
