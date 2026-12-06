import { createHash } from "node:crypto";
export const identityMigration = {
  name: "002_identidade",
  sql: `CREATE TABLE roles(name TEXT PRIMARY KEY) STRICT;
 INSERT INTO roles VALUES ('superadministrador');
 CREATE TABLE users(id INTEGER PRIMARY KEY, login TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, role TEXT NOT NULL REFERENCES roles(name)) STRICT;
 CREATE TABLE sessions(digest TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), expires INTEGER NOT NULL) STRICT;
 CREATE TABLE auth_audit(id INTEGER PRIMARY KEY, event TEXT NOT NULL, user_id INTEGER REFERENCES users(id), at INTEGER NOT NULL) STRICT;
 CREATE TABLE login_limit(slot INTEGER PRIMARY KEY CHECK(slot=1), failures INTEGER NOT NULL, until_ms INTEGER NOT NULL) STRICT;`,
};
export const identityChecksum = createHash("sha256")
  .update(identityMigration.sql)
  .digest("hex");
export const directoryMigration = {
  name: "003_usuarios",
  sql: `
INSERT INTO roles VALUES ('Gerente'),('Colaborador'),('Auditor');
ALTER TABLE users ADD COLUMN name TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN email TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN active INTEGER NOT NULL DEFAULT 1 CHECK(active IN(0,1));
ALTER TABLE users ADD COLUMN forced INTEGER NOT NULL DEFAULT 0 CHECK(forced IN(0,1));
ALTER TABLE users ADD COLUMN created INTEGER;
ALTER TABLE users ADD COLUMN accessed INTEGER;
ALTER TABLE users ADD COLUMN grants TEXT NOT NULL DEFAULT '[]';
UPDATE users SET name=login, created=(SELECT min(at) FROM auth_audit WHERE event='configuração'), accessed=(SELECT max(at) FROM auth_audit WHERE event='login');
`,
};
export const directoryChecksum = createHash("sha256")
  .update(directoryMigration.sql)
  .digest("hex");
