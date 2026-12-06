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
  const headers = { Authorization: "Bearer " + options.token, Cookie: "" };
  const password = "SegredoSintetico-" + randomBytes(10).toString("hex");
  const login = "administrador";
  const send = (url: string, body: object) =>
    fetch(url, {
      method: "POST",
      headers: {
        ...headers,
        "Content-Type": "application/json",
        "X-FlowCheck-Action": "1",
      },
      body: JSON.stringify(body),
    });
  async function signin(url: string, pass = password) {
    const r = await send(url + "/auth/login", { login, password: pass });
    expect(r.status).toBe(200);
    headers.Cookie = r.headers.get("set-cookie")!.split(";")[0];
  }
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
    expect((await fetch(base + "/diagnostics", { headers })).status).toBe(401);
    const { challenge } = await (
      await fetch(base + "/auth/status", { headers })
    ).json();
    const form = { login, password, challenge };
    expect(
      (await send(base + "/auth/setup", { ...form, challenge: "inválido" }))
        .status,
    ).toBe(403);
    const attempts = await Promise.all([
      send(base + "/auth/setup", form),
      send(base + "/auth/setup", form),
    ]);
    expect(attempts.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(
      (await send(base + "/auth/login", { login, password: "incorreta" }))
        .status,
    ).toBe(401);
    await signin(base);
    expect((await send(base + "/auth/logout", {})).status).toBe(200);
    expect((await fetch(base + "/diagnostics", { headers })).status).toBe(401);
    await signin(base);
    expect(
      (
        await send(base + "/auth/password", {
          current: password,
          confirmation: password + "2",
          password: password + "2",
        })
      ).status,
    ).toBe(200);
    expect((await fetch(base + "/diagnostics", { headers })).status).toBe(401);
    expect((await send(base + "/auth/login", { login, password })).status).toBe(
      401,
    );
    await signin(base, password + "2");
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
    const reopenedBase = "http://127.0.0.1:" + reopened.port + "/api/v1";
    await signin(reopenedBase, password + "2");
    const diagnostics = await (
      await fetch("http://127.0.0.1:" + reopened.port + "/api/v1/diagnostics", {
        headers,
      })
    ).json();
    expect(diagnostics.lastProbe.id).toBe(id!);
    expect(diagnostics.lastMigration).toBe("003_usuarios");
    const auditDb = new DatabaseSync(
      join(options.testRoot, "database", "flowcheck.db"),
    );
    try {
      auditDb.exec("UPDATE sessions SET expires=0");
      expect(
        Number(
          auditDb.prepare("SELECT count(*) AS n FROM auth_audit").get()?.n,
        ),
      ).toBeGreaterThan(5);
    } finally {
      auditDb.close();
    }
    expect(
      (await fetch(reopenedBase + "/diagnostics", { headers })).status,
    ).toBe(401);
    for (let i = 0; i < 5; i++)
      expect(
        (
          await send(reopenedBase + "/auth/login", {
            login,
            password: "errada",
          })
        ).status,
      ).toBe(401);
    expect(
      (
        await send(reopenedBase + "/auth/login", {
          login,
          password: password + "2",
        })
      ).status,
    ).toBe(429);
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

test("migra a instalação 0.1.1 e bloqueia restauração anterior à configuração", async () => {
  const root = isolated(),
    storage = openStorage("TEST", root);
  const old = await openDatabase(storage.databasePath, storage.backups);
  const probe = old.writeProbe();
  old.close();
  const snapshot = join(storage.backups, "anterior.db");
  copyFileSync(storage.databasePath, snapshot);
  const token = randomBytes(32).toString("hex"),
    opts = { environment: "TEST" as const, testRoot: root, token };
  const running = await start(opts);
  try {
    const base = "http://127.0.0.1:" + running.port + "/api/v1/auth/";
    const headers = {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
      "X-FlowCheck-Action": "1",
    };
    const { challenge } = await (
      await fetch(base + "status", { headers })
    ).json();
    expect(
      (
        await fetch(base + "setup", {
          method: "POST",
          headers,
          body: JSON.stringify({
            challenge,
            login: "teste",
            password: randomBytes(24).toString("hex"),
          }),
        })
      ).status,
    ).toBe(200);
    const check = new DatabaseSync(storage.databasePath, { readOnly: true });
    try {
      expect(check.prepare("SELECT id FROM technical_probe").get()?.id).toBe(
        probe.id,
      );
    } finally {
      check.close();
    }
  } finally {
    await running.close();
  }
  restoreInstallation(storage.databasePath, snapshot, infrastructureChecksum);
  await expect(start(opts)).rejects.toThrow(
    "identidade de acesso inconsistente",
  );
});

test("protege a administração e revoga acesso após alterações", async () => {
  const opts = {
    environment: "TEST" as const,
    token: randomBytes(32).toString("hex"),
    testRoot: isolated(),
  };
  let api = await start(opts);
  const client = () => {
    let cookie = "";
    return async (path: string, form?: object) => {
      const r = await fetch(
        "http://127.0.0.1:" + api.port + "/api/v1/auth/" + path,
        {
          method: form ? "POST" : "GET",
          headers: {
            Authorization: "Bearer " + opts.token,
            Cookie: cookie,
            ...(form
              ? {
                  "Content-Type": "application/json",
                  "X-FlowCheck-Action": "1",
                }
              : {}),
          },
          body: form ? JSON.stringify(form) : undefined,
        },
      );
      if (r.headers.has("set-cookie"))
        cookie = r.headers.get("set-cookie")!.split(";")[0];
      return r;
    };
  };
  const admin = client(),
    manager = client();
  const secret = () => randomBytes(20).toString("hex");
  const owner = { login: "principal", password: secret() };
  const password = secret().slice(0, 3) + "B1!";
  const form = {
    operation: "create",
    login: "gerente",
    name: "Pessoa Teste",
    email: "pessoa@example.invalid",
    role: "Gerente",
    password,
    confirmation: password,
    grants: ["Consultar", "Alterar"],
  };
  try {
    const { challenge } = await (await admin("status")).json();
    expect((await admin("setup", { ...owner, challenge })).status).toBe(200);
    await admin("login", owner);
    expect((await admin("users", { ...form, email: "" })).status).toBe(400);
    const short = password.slice(1);
    expect(
      (await admin("users", { ...form, password: short, confirmation: short }))
        .status,
    ).toBe(400);
    const { id } = await (await admin("users", form)).json();
    expect(id).toBe(2);
    expect((await admin("users", form)).status).toBe(409);
    expect((await admin("users", { operation: "toggle", id: 1 })).status).toBe(
      403,
    );
    await manager("login", { login: form.login, password });
    expect((await manager("users")).status).toBe(403);
    const replacement = secret().slice(0, 3) + "K2#";
    const restricted = client();
    await restricted("login", { login: form.login, password });
    for (const [current, next, confirmation, expected] of [
      [password, short, short, 400],
      [password, password, password, 400],
      [password, replacement, password, 400],
      [short, replacement, replacement, 401],
    ] as const) {
      expect(
        (await manager("password", { current, password: next, confirmation }))
          .status,
      ).toBe(expected);
    }
    expect((await manager("users")).status).toBe(403);
    expect(
      (
        await manager("password", {
          current: password,
          password: replacement,
          confirmation: replacement,
        })
      ).status,
    ).toBe(200);
    expect((await restricted("users")).status).toBe(401);
    await manager("login", { login: form.login, password: replacement });
    const rows = await (await manager("users")).json();
    expect(rows).toHaveLength(2);
    const other = await (
      await admin("users", {
        ...form,
        login: "funcionario",
        role: "Colaborador",
        grants: [],
      })
    ).json();
    expect(
      (
        await manager("users", {
          operation: "reset",
          id: other.id,
          password,
          confirmation: password,
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await manager("users", {
          ...form,
          operation: "edit",
          id: other.id,
          grants: ["Consultar", "Delegar"],
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await admin("users", {
          operation: "reset",
          id: other.id,
          password: short,
          confirmation: short,
        })
      ).status,
    ).toBe(400);
    expect(JSON.stringify(rows)).not.toMatch(/password|digest|token/);
    expect(
      (
        await manager("users", {
          operation: "edit",
          id,
          ...rows[1],
          grants: ["Delegar"],
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await manager("users", {
          operation: "reset",
          id: 1,
          password,
          confirmation: password,
        })
      ).status,
    ).toBe(403);
    expect((await manager("users", { ...form, login: "outra" })).status).toBe(
      403,
    );
    expect(
      (
        await admin("users", {
          ...form,
          id,
          operation: "edit",
          name: "Nome alterado",
        })
      ).status,
    ).toBe(200);
    expect((await manager("users")).status).toBe(401);
    expect((await admin("users", { operation: "toggle", id })).status).toBe(
      200,
    );
    expect(
      (await manager("login", { login: form.login, password: replacement }))
        .status,
    ).toBe(401);
    await admin("users", { operation: "toggle", id });
    await admin("users", {
      operation: "reset",
      id,
      password,
      confirmation: password,
    });
    await api.close();
    api = await start(opts);
    expect(
      (await manager("login", { login: form.login, password })).status,
    ).toBe(200);
    expect((await (await manager("status")).json()).member).toMatchObject({
      name: "Nome alterado",
      forced: 1,
      active: 1,
    });
  } finally {
    await api.close();
  }
});

test("migração 002 para 003 valida backup e preserva a credencial administrativa", async () => {
  const root = isolated(),
    s = openStorage("TEST", root);
  const opts = {
    environment: "TEST" as const,
    testRoot: root,
    token: randomBytes(32).toString("hex"),
  };
  const headers = {
    Authorization: "Bearer " + opts.token,
    "Content-Type": "application/json",
    "X-FlowCheck-Action": "1",
  };
  const credentials = {
    login: "principal.teste",
    password: randomBytes(20).toString("hex"),
  };
  const api = await start(opts);
  try {
    const base = "http://127.0.0.1:" + api.port + "/api/v1/auth/";
    const { challenge } = await (
      await fetch(base + "status", { headers })
    ).json();
    expect(
      (
        await fetch(base + "setup", {
          method: "POST",
          headers,
          body: JSON.stringify({ ...credentials, challenge }),
        })
      ).status,
    ).toBe(200);
  } finally {
    await api.close();
  }
  const previous = new DatabaseSync(s.databasePath);
  const original = previous
    .prepare("SELECT id,login,password_hash,role FROM users")
    .get();
  try {
    for (const field of [
      "name",
      "email",
      "active",
      "forced",
      "created",
      "accessed",
      "grants",
    ])
      previous.exec("ALTER TABLE users DROP COLUMN " + field);
    previous.exec(
      "DELETE FROM roles WHERE name!='superadministrador'; DELETE FROM migration_history WHERE name='003_usuarios'",
    );
  } finally {
    previous.close();
  }
  const reopened = await start(opts);
  try {
    const snapshot = readdirSync(s.backups).find((file) =>
      file.startsWith("pre-migration-"),
    )!;
    const backup = new DatabaseSync(join(s.backups, snapshot), {
      readOnly: true,
    });
    try {
      expect(backup.prepare("SELECT * FROM users").get()).toEqual(original);
    } finally {
      backup.close();
    }
    const result = await fetch(
      "http://127.0.0.1:" + reopened.port + "/api/v1/auth/login",
      { method: "POST", headers, body: JSON.stringify(credentials) },
    );
    expect(result.status).toBe(200);
  } finally {
    await reopened.close();
  }
});
