import { directoryMigration, identityMigration } from "./identity";
import { createHash, randomUUID } from "node:crypto";
import { statSync } from "node:fs";
import { prepareInstallation, finishInstallation } from "./installation";
import { join } from "node:path";
import { backup, DatabaseSync } from "node:sqlite";
import type { Probe } from "../../contracts/src/index";

const foundation = [
  {
    name: "001_infraestrutura",
    sql: `CREATE TABLE technical_probe (
    slot INTEGER PRIMARY KEY CHECK (slot = 1),
    id TEXT NOT NULL,
    created_at TEXT NOT NULL
  ) STRICT;`,
  },
];

export async function openDatabase(
  path: string,
  backups: string,
  identity = false,
) {
  const migrations = identity
    ? [...foundation, identityMigration, directoryMigration]
    : foundation;
  const checksum = createHash("sha256").update(foundation[0].sql).digest("hex");
  const installation = prepareInstallation(path, checksum);
  const existing = (statSync(path, { throwIfNoEntry: false })?.size ?? 0) > 0;
  const db = new DatabaseSync(path);
  try {
    db.exec(
      "PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000; BEGIN IMMEDIATE;",
    );
    const applied = db
      .prepare(
        "SELECT 1 FROM sqlite_schema WHERE type='table' AND name='migration_history'",
      )
      .get()
      ? db
          .prepare("SELECT name, checksum FROM migration_history ORDER BY name")
          .all()
      : [];
    const checksums = migrations.map((m) =>
      createHash("sha256").update(m.sql).digest("hex"),
    );
    applied.forEach((row, index) => {
      if (
        row.name !== migrations[index]?.name ||
        row.checksum !== checksums[index]
      ) {
        throw new Error("Histórico de migrations incompatível.");
      }
    });
    if (
      (installation.pending || applied.length < migrations.length) &&
      existing
    ) {
      const source = new DatabaseSync(path, { readOnly: true });
      try {
        const snapshot = join(backups, "pre-migration-" + randomUUID() + ".db");
        await backup(source, snapshot);
        const copy = new DatabaseSync(snapshot, { readOnly: true });
        try {
          if (
            copy.prepare("PRAGMA integrity_check").get()?.integrity_check !==
              "ok" ||
            copy.prepare("PRAGMA foreign_key_check").get() ||
            (!installation.pending &&
              copy.prepare("SELECT id FROM installation_identity").get()?.id !==
                installation.id)
          )
            throw Error("Backup prévio inválido.");
        } finally {
          copy.close();
        }
      } finally {
        source.close();
      }
    }
    db.exec(
      "CREATE TABLE IF NOT EXISTS migration_history (name TEXT PRIMARY KEY, checksum TEXT NOT NULL, applied_at TEXT NOT NULL) STRICT;",
    );
    for (let index = applied.length; index < migrations.length; index++) {
      const m = migrations[index]!;
      db.exec(m.sql);
      db.prepare("INSERT INTO migration_history VALUES (?, ?, ?)").run(
        m.name,
        checksums[index]!,
        new Date().toISOString(),
      );
    }
    function checkIntegrity() {
      if (
        db.prepare("PRAGMA quick_check").get()?.quick_check !== "ok" ||
        db.prepare("PRAGMA foreign_key_check").get()
      ) {
        throw new Error("Verificação de integridade falhou.");
      }
    }
    if (installation.pending) {
      db.exec(
        "CREATE TABLE installation_identity(id TEXT PRIMARY KEY NOT NULL) STRICT",
      );
      db.prepare("INSERT INTO installation_identity VALUES (?)").run(
        installation.id,
      );
    }
    checkIntegrity();
    db.exec("COMMIT");
    if (installation.pending) {
      await backup(
        db,
        join(backups, "installation-" + installation.id + ".db"),
      );
      finishInstallation(path, installation.id);
    }
    function lastProbe(): Probe | null {
      const row = db
        .prepare("SELECT id, created_at FROM technical_probe WHERE slot=1")
        .get();
      return row
        ? { id: String(row.id), createdAt: String(row.created_at) }
        : null;
    }
    return {
      checkIntegrity,
      lastProbe,
      connection: db,
      get lastMigration() {
        return String(
          db
            .prepare(
              "SELECT name FROM migration_history ORDER BY name DESC LIMIT 1",
            )
            .get()?.name,
        );
      },
      get sqliteVersion() {
        return String(db.prepare("SELECT sqlite_version() AS v").get()?.v);
      },
      writeProbe() {
        const probe = { id: randomUUID(), createdAt: new Date().toISOString() };
        db.prepare(
          "INSERT OR REPLACE INTO technical_probe(slot,id,created_at) VALUES (1,?,?)",
        ).run(probe.id, probe.createdAt);
        return probe;
      },
      close() {
        db.close();
      },
    };
  } catch (error) {
    db.close();
    throw error;
  }
}

export { restoreInstallation } from "./installation";
export const infrastructureChecksum = createHash("sha256")
  .update(foundation[0].sql)
  .digest("hex");
