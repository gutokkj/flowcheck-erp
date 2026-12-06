import { useEffect, useState } from "react";
import {
  actions,
  passwordIssue,
  actionLabel,
  profileLabel,
  profiles,
  type Member,
} from "../../../packages/contracts/src/users";
import { auth } from "./api";
import { Button } from "./components/ui/button";
const date = (n: number | null) =>
  n ? new Date(n).toLocaleString("pt-BR") : "—";
export function Directory({
  page,
  me,
  change,
  theme,
}: {
  page: string;
  me: Member;
  change: () => void;
  theme: () => void;
}) {
  const [rows, setRows] = useState<Member[]>([]),
    [query, search] = useState(""),
    [error, report] = useState(""),
    [busy, setBusy] = useState(false);
  const [notice, notify] = useState("");
  const [editing, edit] = useState<Partial<Member> | null>(null),
    [tab, select] = useState("Dados gerais"),
    [reset, setReset] = useState(false);
  const can = (a: string) => me.grants.includes(a);
  const load = async () => setRows(await auth("users"));
  useEffect(() => {
    if (me.grants.includes("Consultar")) load().catch((e) => report(e.message));
  }, [me.id]);
  const open = (item: Partial<Member>, password = false) => {
    notify("");
    edit(item);
    select(password ? "Acesso" : "Dados gerais");
    setReset(password);
    report("");
  };
  async function save(data: Record<string, unknown>) {
    const operation = data.operation;
    if (operation === "reset" || operation === "create") {
      const issue = passwordIssue(data.password, data.confirmation);
      if (issue) {
        select("Acesso");
        report(issue);
        return;
      }
    }
    if (
      operation === "reset" &&
      !window.confirm(
        "Redefinir a senha e encerrar as sessões de " + data.login + "?",
      )
    )
      return;
    if (
      operation === "edit" &&
      !window.confirm(
        "Salvar as alterações e encerrar as sessões de " + data.login + "?",
      )
    )
      return;
    if (
      operation === "create" &&
      grants.length &&
      !window.confirm(
        "Conceder as permissões selecionadas a " + data.login + "?",
      )
    )
      return;
    notify("");
    setBusy(true);
    report("");
    try {
      await auth("users", data);
      edit(null);
      notify(
        operation === "create"
          ? "Usuário cadastrado."
          : operation === "edit"
            ? "Cadastro atualizado."
            : operation === "reset"
              ? "Senha redefinida. A troca será obrigatória no próximo acesso."
              : "Situação atualizada.",
      );
      await load();
    } catch (e) {
      report((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const active = rows.filter((u) => u.active).length;
  const grants = editing?.grants ?? [];
  const personal =
    page === "Minha conta" || (page === "Dashboard" && !can("Consultar"));
  return (
    <div className="directory">
      <div className="page-title">
        <h1>{page}</h1>
        {page === "Usuários" && can("Incluir") && !editing && (
          <Button onClick={() => open({ role: "Colaborador", grants: [] })}>
            Novo usuário
          </Button>
        )}
      </div>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
      {personal && (
        <section>
          <h2>{me.name}</h2>
          <p>
            #{me.id} · {me.login} · {profileLabel(me.role)}
          </p>
          <p>{me.email || "E-mail não informado"}</p>
          <p>
            Cadastro em {date(me.created)} · Último acesso em{" "}
            {date(me.accessed)}
          </p>
          <Button onClick={change}>Trocar senha</Button>
        </section>
      )}
      {page === "Configurações" && (
        <section>
          <h2>Aparência</h2>
          <Button onClick={theme}>Alternar tema claro e escuro</Button>
        </section>
      )}
      {page === "Dashboard" && !personal && (
        <div className="metrics">
          {[
            ["Usuários cadastrados", rows.length],
            ["Ativos", active],
            ["Inativos", rows.length - active],
          ].map(([title, count]) => (
            <section key={title}>
              {title}
              <h2>{count}</h2>
            </section>
          ))}
        </div>
      )}
      {page === "Perfis" && (
        <div className="metrics">
          {["superadministrador", ...profiles].map((role) => (
            <section key={role}>
              <h2>{profileLabel(role)}</h2>
              {rows.filter((u) => u.role === role).length} usuários
            </section>
          ))}
        </div>
      )}
      {page === "Permissões" && (
        <section>
          <h2>Acesso à rotina de usuários</h2>
          {rows.map((u) => (
            <p key={u.id}>
              {u.login} · {u.grants.map(actionLabel).join(", ") || "Sem acesso"}
            </p>
          ))}
        </section>
      )}
      {page === "Usuários" && !editing && (
        <section>
          <input
            type="search"
            aria-label="Pesquisar usuários"
            placeholder="Pesquisar nome, usuário ou e-mail"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <table>
            <thead>
              <tr>
                <th>Código</th>
                <th>Nome e usuário</th>
                <th>Perfil</th>
                <th>Situação</th>
                <th>Cadastro / último acesso</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {rows
                .filter((u) =>
                  [u.name, u.login, u.email, String(u.id)]
                    .join(" ")
                    .toLowerCase()
                    .includes(query.toLowerCase()),
                )
                .map((u) => (
                  <tr key={u.id}>
                    <td>{u.id}</td>
                    <td>
                      <b>{u.name}</b>
                      <br />
                      {u.login} · {u.email}
                    </td>
                    <td>{profileLabel(u.role)}</td>
                    <td>{u.active ? "Ativo" : "Inativo"}</td>
                    <td>
                      {date(u.created)}
                      <br />
                      {date(u.accessed)}
                    </td>
                    <td>
                      {u.id !== 1 &&
                        u.id !== me.id &&
                        (!u.grants.length ||
                          (can("Delegar") && u.grants.every(can))) && (
                          <>
                            {can("Alterar") && (
                              <>
                                <Button variant="ghost" onClick={() => open(u)}>
                                  Editar
                                </Button>
                              </>
                            )}
                            {can("Redefinir senhas") && (
                              <Button
                                variant="ghost"
                                onClick={() => open(u, true)}
                              >
                                Redefinir senha
                              </Button>
                            )}
                            {can("Inativar") && (
                              <Button
                                variant="outline"
                                disabled={busy}
                                onClick={() =>
                                  window.confirm(
                                    (u.active ? "Inativar " : "Ativar ") +
                                      u.login +
                                      "?",
                                  ) && save({ operation: "toggle", id: u.id })
                                }
                              >
                                {u.active ? "Inativar" : "Ativar"}
                              </Button>
                            )}
                          </>
                        )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </section>
      )}
      {editing && (
        <section>
          <h2>
            {reset
              ? "Redefinir senha"
              : editing.id
                ? "Editar usuário #" + editing.id
                : "Novo usuário"}
          </h2>
          {!reset &&
            ["Dados gerais", "Acesso", "Permissões"].map((t) => (
              <Button
                key={t}
                variant={t === tab ? "default" : "ghost"}
                onClick={() => select(t)}
              >
                {t}
              </Button>
            ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = Object.fromEntries(new FormData(e.currentTarget));
              void save({
                ...editing,
                ...data,
                operation: reset ? "reset" : editing.id ? "edit" : "create",
              });
            }}
          >
            <fieldset hidden={tab !== "Dados gerais"}>
              <label>
                Nome completo
                <input name="name" defaultValue={editing.name} />
              </label>
              <label>
                E-mail
                <input name="email" defaultValue={editing.email} />
              </label>
            </fieldset>
            <fieldset hidden={tab !== "Acesso"}>
              {!reset && (
                <>
                  <label>
                    Nome de usuário
                    <input name="login" defaultValue={editing.login} />
                  </label>
                  <label>
                    Perfil de acesso
                    <select
                      value={editing.role}
                      onChange={(e) =>
                        edit({ ...editing, role: e.target.value, grants: [] })
                      }
                    >
                      {profiles.map((role) => (
                        <option key={role}>{role}</option>
                      ))}
                    </select>
                  </label>
                </>
              )}
              {(!editing.id || reset) && (
                <>
                  <label>
                    Senha inicial
                    <input
                      type="password"
                      autoComplete="new-password"
                      name="password"
                    />
                  </label>
                  <label>
                    Confirmação da senha
                    <input
                      type="password"
                      autoComplete="new-password"
                      name="confirmation"
                    />
                  </label>
                  <small>
                    Mínimo de 6 caracteres. Troca obrigatória no primeiro
                    acesso.
                  </small>
                </>
              )}
            </fieldset>
            <fieldset hidden={tab !== "Permissões"}>
              <p>Rotina de usuários · Permissões disponíveis para Gerente</p>
              {actions.map((a) => (
                <label key={a}>
                  <input
                    type="checkbox"
                    checked={grants.includes(a)}
                    disabled={
                      editing.role !== "Gerente" || !can("Delegar") || !can(a)
                    }
                    onChange={(e) =>
                      edit({
                        ...editing,
                        grants: e.target.checked
                          ? [...new Set([...grants, "Consultar", a])]
                          : a === "Consultar"
                            ? []
                            : grants.filter((g) => g !== a),
                      })
                    }
                  />
                  {actionLabel(a)}
                </label>
              ))}
            </fieldset>
            <Button type="submit" disabled={busy}>
              Salvar
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                edit(null);
                report("");
              }}
            >
              Cancelar
            </Button>
          </form>
        </section>
      )}
    </div>
  );
}
