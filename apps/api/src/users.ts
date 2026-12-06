import type { DatabaseSync } from "node:sqlite";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import {
  actions,
  passwordIssue,
  profiles,
  type Member,
} from "../../../packages/contracts/src/users";
export function directory(db: DatabaseSync) {
  const query =
    "SELECT id,login,name,email,role,active,created,accessed,forced,grants FROM users";
  function publicRow(row: Record<string, unknown>): Member {
    return {
      ...row,
      grants:
        row.id === 1
          ? [...actions]
          : row.role === "Gerente"
            ? JSON.parse(String(row.grants))
            : [],
    } as Member;
  }
  return {
    get: (id: number) => publicRow(db.prepare(query + " WHERE id=?").get(id)!),
    list: () =>
      db
        .prepare(query + " ORDER BY id")
        .all()
        .map(publicRow),
  };
}
export function userRoutes(
  app: FastifyInstance,
  db: DatabaseSync,
  guard: (r: FastifyRequest, p: FastifyReply) => Promise<unknown>,
  actor: (r: FastifyRequest) => Member,
  encode: (s: string) => string,
  tx: <T>(fn: () => T) => T,
) {
  const store = directory(db);
  app.get("/api/v1/auth/users", { preHandler: guard }, async (r, p) => {
    const me = actor(r);
    if (me.forced || !me.grants.includes("Consultar"))
      return p.code(403).send({ error: "Consulta não autorizada." });
    return store.list();
  });
  app.post("/api/v1/auth/users", { preHandler: guard }, async (r, p) => {
    const reject = (error: string, status = 400) =>
      p.code(status).send({ error });
    const b = r.body as Partial<Member> & {
      operation?: string;
      password?: string;
      confirmation?: string;
    };
    if (!b || r.headers["x-flowcheck-action"] !== "1")
      return reject("Operação inválida.", 403);
    return tx(() => {
      const me = actor(r);
      const op = b.operation;
      const target =
        op === "create" ? undefined : store.list().find((u) => u.id === b.id);
      const can = (a: string) => me.grants.includes(a);
      if (
        me.forced ||
        !can("Consultar") ||
        (!target && op !== "create") ||
        target?.id === 1 ||
        target?.id === me.id
      )
        return reject("Conta protegida ou acesso negado.", 403);
      const grants = b.grants ?? target?.grants ?? [];
      const manageable =
        me.id === 1 ||
        !target?.grants.length ||
        (can("Delegar") && target.grants.every(can));
      if (!manageable) return reject("Perfil protegido.", 403);
      const issue = passwordIssue(b.password, b.confirmation);
      let id = target?.id;
      if (op === "toggle" && target && can("Inativar")) {
        db.prepare("UPDATE users SET active=1-active WHERE id=?").run(
          target.id,
        );
      } else if (op === "reset" && target && can("Redefinir senhas")) {
        if (issue) return reject(issue);
        db.prepare("UPDATE users SET password_hash=?,forced=1 WHERE id=?").run(
          encode(b.password!),
          target.id,
        );
      } else if (
        (op === "create" && can("Incluir")) ||
        (op === "edit" && target && can("Alterar"))
      ) {
        if (
          !Array.isArray(grants) ||
          grants.some((g) => !can(g)) ||
          (!can("Delegar") &&
            JSON.stringify(grants) !== JSON.stringify(target?.grants ?? [])) ||
          (grants.length &&
            (b.role !== "Gerente" || !grants.includes("Consultar")))
        )
          return reject("Delegação não autorizada.", 403);
        if (
          typeof b.name !== "string" ||
          b.name.trim().length < 2 ||
          b.name.length > 120 ||
          typeof b.login !== "string" ||
          !/^[a-zA-Z0-9._@-]{3,80}$/.test(b.login) ||
          typeof b.email !== "string" ||
          b.email.length > 180 ||
          !/^\S+@[^@\s]+\.\S+$/.test(b.email) ||
          !profiles.includes(b.role ?? "")
        )
          return reject("Confira nome, usuário, e-mail e perfil.");
        const login = b.login.toLowerCase();
        if (
          db
            .prepare("SELECT id FROM users WHERE login=? AND id<>?")
            .get(login, id ?? 0)
        )
          return reject("Usuário já cadastrado.", 409);
        const values = [
          b.name.trim(),
          login,
          b.email,
          b.role!,
          JSON.stringify(grants),
        ];
        if (target)
          db.prepare(
            "UPDATE users SET name=?,login=?,email=?,role=?,grants=? WHERE id=?",
          ).run(...values, target.id);
        else {
          if (issue) return reject(issue);
          id = Number(
            db
              .prepare(
                "INSERT INTO users(name,login,email,role,grants,password_hash,forced,created) VALUES(?,?,?,?,?,?,1,?)",
              )
              .run(...values, encode(b.password!), Date.now()).lastInsertRowid,
          );
        }
      } else return reject("Operação não autorizada.", 403);
      db.prepare("DELETE FROM sessions WHERE user_id=?").run(id!);
      db.prepare("INSERT INTO auth_audit(event,user_id,at) VALUES(?,?,?)").run(
        "users." + op + " #" + id,
        me.id,
        Date.now(),
      );
      return { id };
    });
  });
}
