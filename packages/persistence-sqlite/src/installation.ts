import { directoryChecksum, identityChecksum } from "./identity";
import { randomUUID } from "node:crypto";
import {
  existsSync,
  statSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
  mkdtempSync,
  copyFileSync,
  constants,
} from "node:fs";
import { dirname, join, basename } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { checkFile } from "../../storage-local/src/index";

type State = "criando" | "pronta" | "recuperando";
function fail(reason: string): never {
  throw new Error("Instalação bloqueada: " + reason);
}
function manifest(path: string) {
  return join(dirname(dirname(path)), "config", "installation.json");
}
function read(path: string): { id: string; state: State } {
  const file = manifest(path);
  checkFile(file);
  try {
    const value = JSON.parse(readFileSync(file, "utf8"));
    if (
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        value.id,
      ) &&
      ["criando", "pronta", "recuperando"].includes(value.state)
    )
      return value;
  } catch {
    /* O diagnóstico externo não inclui conteúdo do arquivo. */
  }
  return fail("identificação externa inconsistente.");
}
function save(path: string, id: string, state: State, first = false) {
  const dest = manifest(path);
  const file = first ? dest : dest + "." + randomUUID() + ".tmp";
  writeFileSync(file, JSON.stringify({ id, state }), {
    flag: "wx",
    flush: true,
  });
  if (!first) renameSync(file, dest);
}
export function finishInstallation(path: string, id: string) {
  save(path, id, "pronta");
}

function inspect(path: string, checksum: string, id?: string) {
  checkFile(path);
  if (!existsSync(path)) fail("banco ausente.");
  if (!statSync(path).size) fail("banco com zero bytes.");
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    if (
      db.prepare("PRAGMA integrity_check").get()?.integrity_check !== "ok" ||
      db.prepare("PRAGMA foreign_key_check").get()
    )
      fail("integridade inválida.");
    const rows = db
      .prepare(
        "SELECT name,checksum,applied_at FROM migration_history ORDER BY name",
      )
      .all();
    const tables = db
      .prepare(
        "SELECT name FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%' ORDER BY name",
      )
      .all()
      .map((r) => r.name);
    const expected = id
      ? ["installation_identity", "migration_history", "technical_probe"]
      : ["migration_history", "technical_probe"];
    if (
      id &&
      (rows.length === 2 ||
        (rows.length === 3 &&
          rows[2].name === "003_usuarios" &&
          rows[2].checksum === directoryChecksum)) &&
      rows[1].name === "002_identidade" &&
      rows[1].checksum === identityChecksum
    )
      expected.push("roles", "users", "sessions", "auth_audit", "login_limit");
    expected.sort();
    if (
      JSON.stringify(tables) !== JSON.stringify(expected) ||
      (rows.length !== 1 && expected.length !== 8) ||
      rows[0].name !== "001_infraestrutura" ||
      rows[0].checksum !== checksum
    )
      fail("estrutura ou histórico incompatível.");
    const cols = db.prepare("PRAGMA table_info(technical_probe)").all();
    if (
      cols.map((c) => [c.name, c.type, c.pk].join("/")).join(",") !==
      "slot/INTEGER/1,id/TEXT/0,created_at/TEXT/0"
    )
      fail("estrutura de registros incompatível.");
    if (id) {
      const ids = db.prepare("SELECT id FROM installation_identity").all();
      if (ids.length !== 1 || ids[0].id !== id)
        fail("identidade do banco divergente.");
    }
  } catch (e) {
    if (e instanceof Error && e.message.startsWith("Instalação bloqueada"))
      throw e;
    fail("banco corrompido ou estrutura incompatível.");
  } finally {
    db.close();
  }
}
export function prepareInstallation(path: string, checksum: string) {
  const file = manifest(path);
  checkFile(file);
  if (existsSync(file)) {
    const { id, state } = read(path);
    if (state !== "pronta")
      fail(
        "operação interrompida (" +
          state +
          "). Recuperação autorizada necessária.",
      );
    inspect(path, checksum, id);
    return { id, pending: false };
  }
  if (existsSync(path)) inspect(path, checksum);
  else {
    const root = dirname(dirname(path));
    if (
      readdirSync(dirname(path)).length ||
      ["backups", "logs", "uploads"].some(
        (d) => readdirSync(join(root, d)).length,
      )
    )
      fail("banco ausente com vestígios de instalação anterior.");
  }
  const id = randomUUID();
  save(path, id, "criando", true);
  return { id, pending: true };
}

// Manutenção offline explícita. Cada tentativa conserva um diretório de evidências independente.
export function restoreInstallation(
  path: string,
  source: string,
  checksum: string,
) {
  const { id } = read(path);
  for (const suffix of ["-wal", "-shm", "-journal"])
    if (existsSync(source + suffix))
      fail("backup deve ser um snapshot SQLite autônomo.");
  inspect(source, checksum, id);
  const directory = dirname(path);
  const stage = mkdtempSync(join(dirname(directory), "restauracao-"));
  const candidate = join(stage, basename(path));
  copyFileSync(source, candidate, constants.COPYFILE_EXCL);
  inspect(candidate, checksum, id);
  save(path, id, "recuperando");
  renameSync(directory, join(dirname(directory), "evidencia-" + randomUUID()));
  renameSync(stage, directory);
  inspect(path, checksum, id);
  finishInstallation(path, id);
}
