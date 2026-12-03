import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import {
  basename,
  dirname,
  isAbsolute,
  join,
  relative,
  resolve,
} from "node:path";
import { tmpdir } from "node:os";
import type { Environment } from "../../domain/src/index";

const marker = ".flowcheck-test-root";
const signature = "FlowCheck TEST v1\n";

function checkDirectory(path: string) {
  const stat = lstatSync(path);
  if (
    !stat.isDirectory() ||
    stat.isSymbolicLink() ||
    relative(path, realpathSync(path)) !== ""
  ) {
    throw new Error("Diretório redirecionado ou inválido.");
  }
}

export function checkFile(path: string) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (stat && (!stat.isFile() || stat.isSymbolicLink() || stat.nlink !== 1)) {
    throw new Error("Arquivo compartilhado ou redirecionado.");
  }
}

function tempBase() {
  const base = realpathSync(tmpdir());
  if (process.env.APPDATA) {
    const appData = realpathSync(process.env.APPDATA);
    for (const name of ["FlowCheck", "FlowCheck-Dev"]) {
      const distance = relative(join(appData, name), base);
      if (
        !distance ||
        (!isAbsolute(distance) && distance.split(/[\\/]/)[0] !== "..")
      ) {
        throw new Error("Diretório temporário dentro de dados operacionais.");
      }
    }
  }
  return base;
}

export function createTestRoot() {
  const base = tempBase();
  const root = mkdtempSync(join(base, "flowcheck-test-"));
  writeFileSync(join(root, marker), signature, { flag: "wx" });
  return root;
}

function getTestRoot(candidate?: string) {
  const root = candidate ?? createTestRoot();
  if (
    !isAbsolute(root) ||
    relative(tempBase(), dirname(resolve(root))) !== "" ||
    !/^flowcheck-test-[A-Za-z0-9]{6}$/.test(basename(root))
  ) {
    throw new Error("Raiz TEST fora da área temporária exclusiva.");
  }
  checkDirectory(root);
  const markerPath = join(root, marker);
  checkFile(markerPath);
  if (readFileSync(markerPath, "utf8") !== signature)
    throw new Error("Marcador TEST inválido.");
  return root;
}

export function openStorage(environment: Environment, testRoot?: string) {
  const automated =
    process.env.VITEST ||
    process.env.NODE_ENV === "test" ||
    process.env.FLOWCHECK_ENV === "TEST";
  if ((automated || testRoot !== undefined) && environment !== "TEST") {
    throw new Error("Execução de testes exige ambiente TEST.");
  }
  let root: string;
  if (environment === "TEST") {
    root = getTestRoot(testRoot);
  } else {
    if (environment !== "DEV" && environment !== "HML")
      throw new Error("Ambiente inválido.");
    const base = process.env.APPDATA;
    if (!base || !isAbsolute(base)) throw new Error("APPDATA indisponível.");
    root = join(
      realpathSync(base),
      environment === "DEV" ? "FlowCheck-Dev" : "FlowCheck",
    );
    if (!existsSync(root)) mkdirSync(root);
  }
  checkDirectory(root);
  for (const name of ["database", "uploads", "backups", "logs", "config"]) {
    const path = join(root, name);
    if (!existsSync(path)) mkdirSync(path);
    checkDirectory(path);
  }
  const databasePath = join(root, "database", "flowcheck.db");
  for (const suffix of ["", "-wal", "-shm", "-journal"])
    checkFile(databasePath + suffix);
  return {
    root,
    databasePath,
    backups: join(root, "backups"),
    logs: join(root, "logs"),
  };
}
