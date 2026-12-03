import { afterEach, expect, test } from "vitest";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import {
  mkdtempSync,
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
import { openDatabase } from "../../../packages/persistence-sqlite/src/index";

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
  const original = new DatabaseSync(storage.databasePath);
  original.exec(
    "CREATE TABLE fixture(id INTEGER); INSERT INTO fixture VALUES (42)",
  );
  original.close();
  const migrated = await openDatabase(storage.databasePath, storage.backups);
  expect(migrated.lastMigration).toBe("001_infraestrutura");
  migrated.close();
  const snapshot = new DatabaseSync(
    join(storage.backups, readdirSync(storage.backups)[0]!),
    { readOnly: true },
  );
  expect(snapshot.prepare("SELECT id FROM fixture").get()?.id).toBe(42);
  expect(
    snapshot
      .prepare("SELECT 1 FROM sqlite_schema WHERE name='technical_probe'")
      .get(),
  ).toBeUndefined();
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
