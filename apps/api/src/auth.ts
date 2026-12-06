import { passwordIssue } from "../../../packages/contracts/src/users";
import { directory, userRoutes } from "./users";
import { version } from "../../../package.json";
import {
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type { DatabaseSync } from "node:sqlite";
import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";

const secret = () => randomBytes(32).toString("hex");
const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
function derive(password: string, salt: string) {
  return scryptSync(password, salt, 64, {
    N: 32768,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024,
  });
}
function encode(password: string) {
  const salt = secret();
  return ["scrypt-v1", salt, derive(password, salt).toString("hex")].join("$");
}
function verify(password: string, stored: string) {
  const [version, salt, key] = stored.split("$");
  return (
    version === "scrypt-v1" &&
    timingSafeEqual(derive(password, salt), Buffer.from(key, "hex"))
  );
}

export function registerAuth(
  app: FastifyInstance,
  db: DatabaseSync,
  seal: string,
  environment: string,
  technical: (r: FastifyRequest, p: FastifyReply) => Promise<unknown>,
) {
  const cookie = "flowcheck_" + environment + "_" + secret().slice(0, 12);
  const dummy = encode(secret());
  const challenge = { value: secret(), until: Date.now() + 600000 };
  function audit(event: string, user: number | null = null) {
    db.prepare("INSERT INTO auth_audit(event,user_id,at) VALUES(?,?,?)").run(
      event,
      user,
      Date.now(),
    );
  }
  function tx<T>(fn: () => T) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      db.exec("COMMIT");
      return result;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  function configured() {
    const user = db
      .prepare(
        "SELECT login FROM users WHERE id=1 AND role='superadministrador'",
      )
      .get();
    const identity = db.prepare("SELECT id FROM installation_identity").get()!;
    if (existsSync(seal)) {
      if (
        !user ||
        readFileSync(seal, "utf8") !== JSON.stringify([identity.id, user.login])
      )
        throw Error(
          "Instalação bloqueada: identidade de acesso inconsistente.",
        );
      return true;
    }
    if (
      db
        .prepare(
          "SELECT 1 FROM users UNION ALL SELECT 1 FROM auth_audit WHERE event='configuração' LIMIT 1",
        )
        .get()
    )
      throw Error(
        "Instalação bloqueada: configuração de acesso inconsistente.",
      );
    return false;
  }
  configured();
  function session(r: FastifyRequest) {
    const raw = r.headers.cookie
      ?.split(/;\s*/)
      .find((c) => c.startsWith(cookie + "="))
      ?.slice(cookie.length + 1);
    if (!raw || !/^[a-f0-9]{64}$/.test(raw)) return;
    return db
      .prepare(
        "SELECT users.id,login,role FROM users JOIN sessions ON users.id=sessions.user_id WHERE active=1 AND digest=? AND expires>?",
      )
      .get(digest(raw), Date.now()) as
      { id: number; login: string; role: string } | undefined;
  }
  const deny = (p: FastifyReply, status: number, error: string) =>
    p.code(status).send({ error });
  const signedIn = async (r: FastifyRequest, p: FastifyReply) => {
    await technical(r, p);
    if (p.sent) return;
    const u = session(r);
    if (!u) return deny(p, 401, "Sessão encerrada. Entre novamente.");
  };
  const actor = (r: FastifyRequest) => directory(db).get(session(r)!.id);
  userRoutes(app, db, signedIn, actor, encode, tx);
  const protectedRoute = async (r: FastifyRequest, p: FastifyReply) => {
    await signedIn(r, p);
    if (p.sent) return;
    const u = actor(r);
    if (u.id !== 1 || u.forced || u.role !== "superadministrador")
      return deny(p, 403, "Permissão insuficiente.");
  };
  app.get("/api/v1/auth/status", { preHandler: technical }, async (r) => {
    const ready = configured();
    if (!ready && Date.now() >= challenge.until) {
      challenge.value = secret();
      challenge.until = Date.now() + 600000;
    }
    return {
      configured: ready,
      environment,
      version,
      member: session(r) ? actor(r) : null,
      login: session(r)?.login ?? null,
      challenge: ready ? undefined : challenge.value,
    };
  });
  type Form = {
    login?: string;
    password?: string;
    current?: string;
    confirmation?: string;
    challenge?: string;
  };
  for (const action of ["setup", "login", "password", "logout"] as const) {
    app.post<{ Body: Form }>(
      "/api/v1/auth/" + action,
      {
        preHandler:
          action === "password" || action === "logout" ? signedIn : technical,
      },
      async (r, p) => {
        if (r.headers["x-flowcheck-action"] !== "1")
          return deny(p, 403, "Origem não autorizada.");
        const form = r.body ?? {};
        const password = form.password;
        if (action === "password" || action === "setup") {
          const issue = passwordIssue(
            password,
            action === "setup" ? password : form.confirmation,
          );
          if (issue) return deny(p, 400, issue);
        }
        if (
          action === "login" &&
          (typeof password !== "string" ||
            !password.length ||
            password.length > 128)
        )
          return deny(p, 400, "Senha inválida.");
        const login =
          typeof form.login === "string" ? form.login.trim().toLowerCase() : "";
        if (
          (action === "setup" || action === "login") &&
          !/^[a-z0-9._@-]{3,80}$/.test(login)
        )
          return deny(p, 400, "Identificação de usuário inválida.");
        if (action === "setup") {
          if (configured())
            return deny(p, 409, "Primeiro acesso já concluído.");
          if (
            form.challenge !== challenge.value ||
            Date.now() >= challenge.until
          )
            return deny(p, 403, "Autorização de configuração expirada.");
          return tx(() => {
            if (configured())
              return deny(p, 409, "Primeiro acesso já concluído.");
            db.prepare(
              "INSERT INTO users(id,login,password_hash,role,name,created) VALUES(1,?,?,'superadministrador',?,?)",
            ).run(login, encode(password!), login, Date.now());
            audit("configuração", 1);
            writeFileSync(
              seal,
              JSON.stringify([
                db.prepare("SELECT id FROM installation_identity").get()!.id,
                login,
              ]),
              { flag: "wx", flush: true },
            );
            return { ok: true };
          });
        }
        const clear = () =>
          p.header(
            "Set-Cookie",
            cookie + "=; HttpOnly; SameSite=Strict; Path=/api/v1; Max-Age=0",
          );
        if (action === "logout") {
          const u = session(r)!;
          const raw = r.headers
            .cookie!.split(/;\s*/)
            .find((c) => c.startsWith(cookie + "="))!
            .slice(cookie.length + 1);
          tx(() => {
            db.prepare("DELETE FROM sessions WHERE digest=?").run(digest(raw));
            audit("logout", u.id);
          });
          clear();
          return { ok: true };
        }
        const limit = db
          .prepare("SELECT failures,until_ms FROM login_limit WHERE slot=1")
          .get();
        if (
          limit &&
          Number(limit.failures) >= 5 &&
          Number(limit.until_ms) > Date.now()
        )
          return deny(p, 429, "Tentativas excedidas. Aguarde 15 minutos.");
        const u = db
          .prepare("SELECT * FROM users WHERE login=?")
          .get(action === "login" ? login : session(r)!.login);
        const supplied = action === "login" ? password : form.current;
        if (typeof supplied !== "string" || supplied.length > 128)
          return deny(p, 400, "Senha inválida.");
        if (
          !verify(supplied, String(u?.password_hash ?? dummy)) ||
          !u ||
          !u.active
        ) {
          tx(() => {
            const failures =
              Number(limit?.until_ms) > Date.now()
                ? Number(limit?.failures) + 1
                : 1;
            db.prepare("INSERT OR REPLACE INTO login_limit VALUES(1,?,?)").run(
              failures,
              Date.now() + 900000,
            );
            audit("credencial recusada");
          });
          return deny(
            p,
            401,
            action === "password"
              ? "Senha atual incorreta."
              : "Usuário ou senha inválidos.",
          );
        }
        return tx(() => {
          db.exec("DELETE FROM login_limit");
          if (action === "password") {
            if (password === supplied)
              return deny(p, 400, "Escolha uma senha diferente.");
            db.prepare(
              "UPDATE users SET password_hash=?,forced=0 WHERE id=?",
            ).run(encode(password!), u.id);
            db.prepare("DELETE FROM sessions WHERE user_id=?").run(u.id);
            audit("senha alterada", Number(u.id));
            clear();
          } else {
            db.prepare("UPDATE users SET accessed=? WHERE id=?").run(
              Date.now(),
              u.id,
            );
            const raw = secret();
            db.prepare("DELETE FROM sessions WHERE expires<=?").run(Date.now());
            db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
              digest(raw),
              u.id,
              Date.now() + 3600000,
            );
            p.header(
              "Set-Cookie",
              cookie + "=" + raw + "; HttpOnly; SameSite=Strict; Path=/api/v1",
            );
            audit("login", Number(u.id));
          }
          return { ok: true };
        });
      },
    );
  }
  return protectedRoute;
}
