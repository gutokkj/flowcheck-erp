import api from "../dist/server.cjs";
import path from "node:path";
const [environment, filename, confirmation] = process.argv.slice(2);
if (
  !["DEV", "TEST", "HML"].includes(environment) ||
  !filename ||
  path.basename(filename) !== filename ||
  !filename.endsWith(".db") ||
  confirmation !== "--confirmar"
)
  throw Error(
    "Feche o aplicativo. Informe ambiente, arquivo .db da pasta backups e --confirmar.",
  );
const storage = api.openStorage(environment, process.env.FLOWCHECK_TEST_ROOT);
api.restoreInstallation(
  storage.databasePath,
  path.join(storage.backups, filename),
  api.infrastructureChecksum,
);
console.log("Banco restaurado. Dados anteriores preservados para análise.");
