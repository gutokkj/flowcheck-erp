import { afterEach, expect, test } from "vitest";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import {
  mkdtempSync,
  copyFileSync,
  writeFileSync,
  existsSync,
  rmdirSync,
  unlinkSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { DatabaseSync } from "node:sqlite";
import { start, createTestRoot } from "./server";
import { openStorage } from "../../../packages/storage-local/src/index";
import {
  restoreInstallation,
  infrastructureChecksum,
  openDatabase,
} from "../../../packages/persistence-sqlite/src/index";

const roots: string[] = [];
function isolated() {
  const root = createTestRoot();
  roots.push(root);
  return root;
}
afterEach(() => {
  for (const root of roots.splice(0)) {
    openStorage("TEST", root);
    rmSync(root, { recursive: true });
  }
});

test("rejeita ambiente operacional e raiz não marcada antes de abrir banco", () => {
  for (const environment of ["DEV", "HML"] as const)
    expect(() => openStorage(environment)).toThrow();
  expect(() => openStorage("TEST", tmpdir())).toThrow();
  const unmarked = mkdtempSync(join(tmpdir(), "flowcheck-test-"));
  try {
    expect(() => openStorage("TEST", unmarked)).toThrow();
  } finally {
    rmdirSync(unmarked);
  }
});

test("rejeita uma junção que escapa da raiz", () => {
  const root = isolated();
  const link = join(root, "database");
  symlinkSync(
    tmpdir(),
    link,
    process.platform === "win32" ? "junction" : "dir",
  );
  try {
    expect(() => openStorage("TEST", root)).toThrow();
  } finally {
    unlinkSync(link);
  }
});

test("migra banco existente com backup e rejeita checksum alterado", async () => {
  const storage = openStorage("TEST", isolated());
  const first = await openDatabase(storage.databasePath, storage.backups);
  const probe = first.writeProbe();
  first.close();
  const original = new DatabaseSync(storage.databasePath);
  original.exec("DROP TABLE installation_identity");
  original.close();
  unlinkSync(join(storage.root, "config", "installation.json"));
  const migrated = await openDatabase(storage.databasePath, storage.backups);
  expect(migrated.lastMigration).toBe("001_infraestrutura");
  migrated.close();
  const snapshot = new DatabaseSync(
    join(
      storage.backups,
      readdirSync(storage.backups).find((name) =>
        name.startsWith("pre-migration-"),
      )!,
    ),
    { readOnly: true },
  );
  expect(snapshot.prepare("SELECT id FROM technical_probe").get()?.id).toBe(
    probe.id,
  );
  snapshot.close();
  const edited = new DatabaseSync(storage.databasePath);
  edited.exec("UPDATE migration_history SET checksum='alterado'");
  edited.close();
  await expect(
    openDatabase(storage.databasePath, storage.backups),
  ).rejects.toThrow("incompatível");
});

test("serve em loopback, autoriza diagnóstico, persiste registro após reinício e encerra a porta", async () => {
  const options = {
    environment: "TEST" as const,
    token: randomBytes(32).toString("hex"),
    testRoot: isolated(),
  };
  const headers = { Authorization: "Bearer " + options.token };
  const api = await start(options);
  const base = "http://127.0.0.1:" + api.port + "/api/v1";
  let id: string;
  try {
    expect((await fetch(base + "/health")).ok).toBe(true);
    expect((await fetch(base + "/diagnostics")).status).toBe(401);
    expect(
      (
        await fetch(base + "/diagnostics", {
          headers: { ...headers, Origin: "https://example.invalid" },
        })
      ).status,
    ).toBe(403);
    expect(
      (await fetch(base + "/persistence", { method: "POST" })).status,
    ).toBe(401);
    expect(
      (await fetch(base + "/diagnostics?unknown=1", { headers })).status,
    ).toBe(400);
    const initial = await (
      await fetch(base + "/diagnostics", { headers })
    ).json();
    expect(initial.lastProbe).toBeNull();
    expect(initial.databasePath).toBe(
      join(options.testRoot, "database", "flowcheck.db"),
    );
    const response = await fetch(base + "/persistence", {
      method: "POST",
      headers,
    });
    expect(response.ok).toBe(true);
    id = (await response.json()).id;
  } finally {
    await api.close();
  }
  await expect(fetch(base + "/health")).rejects.toThrow();
  const reopened = await start(options);
  try {
    const diagnostics = await (
      await fetch("http://127.0.0.1:" + reopened.port + "/api/v1/diagnostics", {
        headers,
      })
    ).json();
    expect(diagnostics.lastProbe.id).toBe(id!);
    expect(diagnostics.lastMigration).toBe("001_infraestrutura");
    expect(
      readFileSync(join(options.testRoot, "logs", "api.log"), "utf8"),
    ).not.toContain(options.token);
  } finally {
    await reopened.close();
  }
});

test.each(["zero", "ausente", "corrompido", "divergente", "interrompida"])(
  "bloqueia %s sem modificar o banco e recupera o registro original",
  async (fault) => {
    const s = openStorage("TEST", isolated());
    const first = await openDatabase(s.databasePath, s.backups);
    const original = first.writeProbe();
    first.close();
    const backup = join(s.backups, "snapshot.db");
    copyFileSync(s.databasePath, backup);
    if (fault === "zero") writeFileSync(s.databasePath, "");
    if (fault === "ausente") unlinkSync(s.databasePath);
    if (fault === "corrompido") writeFileSync(s.databasePath, "danificado");
    if (fault === "divergente") {
      const db = new DatabaseSync(s.databasePath);
      db.exec("UPDATE installation_identity SET id='outra'");
      db.close();
    }
    if (fault === "interrompida") {
      const file = join(s.root, "config", "installation.json");
      const m = JSON.parse(readFileSync(file, "utf8"));
      writeFileSync(file, JSON.stringify({ ...m, state: "criando" }));
    }
    const contents = () =>
      existsSync(s.databasePath) ? readFileSync(s.databasePath) : null;
    const before = contents();
    await expect(openDatabase(s.databasePath, s.backups)).rejects.toThrow(
      "bloqueada",
    );
    expect(contents()).toEqual(before);
    const bad = join(s.backups, "invalido.db");
    writeFileSync(bad, "invalido");
    expect(() =>
      restoreInstallation(s.databasePath, bad, infrastructureChecksum),
    ).toThrow();
    expect(contents()).toEqual(before);
    restoreInstallation(s.databasePath, backup, infrastructureChecksum);
    const reopened = await openDatabase(s.databasePath, s.backups);
    try {
      expect(reopened.lastProbe()).toEqual(original);
    } finally {
      reopened.close();
    }
  },
);
