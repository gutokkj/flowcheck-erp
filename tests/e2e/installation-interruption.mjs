import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import api from "../../dist/server.cjs";

const token = randomBytes(32).toString("hex");
for (const scenario of ["criação", "adoção", "recuperação"]) {
  test("interrupção real do subprocesso durante " + scenario, async () => {
    const root = api.createTestRoot();
    const options = { environment: "TEST", testRoot: root, token };
    const storage = api.openStorage("TEST", root);
    const marker = path.join(root, "config", "installation.json");
    let original;
    if (scenario !== "criação") {
      const running = await api.start(options);
      try {
        original = {
          id: randomBytes(16).toString("hex"),
          createdAt: new Date().toISOString(),
        };
        const fixture = new DatabaseSync(storage.databasePath);
        fixture
          .prepare("INSERT INTO technical_probe VALUES(1,?,?)")
          .run(original.id, original.createdAt);
        fixture.close();
      } finally {
        await running.close();
      }
      if (scenario === "adoção") {
        const db = new DatabaseSync(storage.databasePath);
        db.exec(
          "DROP TABLE installation_identity; DROP TABLE sessions; DROP TABLE auth_audit; DROP TABLE users; DROP TABLE roles; DROP TABLE login_limit; DELETE FROM migration_history WHERE name!='001_infraestrutura'",
        );
        db.close();
        fs.unlinkSync(marker);
      } else
        fs.copyFileSync(
          storage.databasePath,
          path.join(storage.backups, "record.db"),
        );
    }
    const worker = spawnSync(
      process.execPath,
      [
        "--input-type=commonjs",
        "-e",
        `
    const fs=require("node:fs"),path=require("node:path"),api=require("./dist/server.cjs");
    const [scenario,root]=process.argv.slice(1), s=api.openStorage("TEST",root);
    const rename=fs.renameSync,write=fs.writeFileSync;
    fs.writeFileSync=(file,...args)=>{write(file,...args);if(scenario==="criação" && path.basename(file)==="installation.json")process.exit(77)};
    fs.renameSync=(from,to)=>{if(scenario==="adoção" && path.basename(to)==="installation.json")process.exit(77);rename(from,to);if(scenario==="recuperação" && path.basename(to).startsWith("evidencia-"))process.exit(77)};
    if(scenario==="recuperação")api.restoreInstallation(s.databasePath,path.join(s.backups,"record.db"),api.infrastructureChecksum);
    else api.start({environment:"TEST",testRoot:root,token:require("node:crypto").randomBytes(32).toString("hex")});
  `,
        scenario,
        root,
      ],
      { env: { ...process.env, FLOWCHECK_ENV: "TEST" }, timeout: 15000 },
    );
    assert.equal(worker.status, 77, worker.stderr?.toString());
    await assert.rejects(api.start(options), /interrompida/);
    if (scenario === "criação") {
      assert.equal(fs.existsSync(storage.databasePath), false);
      return;
    }
    const id = JSON.parse(fs.readFileSync(marker)).id;
    api.restoreInstallation(
      storage.databasePath,
      path.join(
        storage.backups,
        scenario === "adoção" ? "installation-" + id + ".db" : "record.db",
      ),
      api.infrastructureChecksum,
    );
    const restarted = await api.start(options);
    try {
      const check = new DatabaseSync(storage.databasePath, { readOnly: true });
      assert.deepEqual(
        {
          ...check
            .prepare("SELECT id,created_at AS createdAt FROM technical_probe")
            .get(),
        },
        original,
      );
      check.close();
      assert.equal(JSON.parse(fs.readFileSync(marker)).id, id);
    } finally {
      await restarted.close();
    }
  });
}
