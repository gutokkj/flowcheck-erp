import {
  passwordIssue,
  profileLabel,
  type Member,
} from "../../../packages/contracts/src/users";
import { useState, useEffect } from "react";
import { App } from "./App";
import { auth } from "./api";
import { Button } from "./components/ui/button";
interface Status {
  member: Member | null;
  environment: string;
  version: string;
  configured: boolean;
  login: string | null;
  challenge?: string;
}
export function Access() {
  const [status, setStatus] = useState<Status | null>(null),
    [error, setError] = useState(""),
    [change, setChange] = useState(false),
    [busy, setBusy] = useState(false);
  const [visible, show] = useState(false);
  const [notice, notify] = useState("");
  const refresh = async () => setStatus(await auth("status"));
  useEffect(() => {
    refresh().catch((e) => setError(e.message));
    const id = setInterval(() => refresh().catch(() => setStatus(null)), 30000);
    return () => clearInterval(id);
  }, []);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    notify("");
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha no acesso.");
    } finally {
      setBusy(false);
    }
  };
  if (status?.login && status.member && !status.member.forced && !change)
    return (
      <App
        member={status.member}
        change={() => setChange(true)}
        account={
          <>
            <strong>
              {status.member.name} · {profileLabel(status.member.role)}
            </strong>
            <small>
              {status.environment} · v{status.version}
            </small>
            <Button variant="ghost" onClick={() => setChange(true)}>
              Alterar senha
            </Button>
            <Button
              variant="ghost"
              onClick={() =>
                void run(async () => {
                  await auth("logout", {});
                  await refresh();
                })
              }
            >
              Sair
            </Button>
            {error && <span role="alert">{error}</span>}
          </>
        }
      />
    );
  const mode = status?.login
    ? "password"
    : status?.configured
      ? "login"
      : "setup";
  return (
    <main className="access-screen">
      <section className="access-card">
        <strong>FlowCheck</strong>
        <Button
          variant="ghost"
          onClick={() => {
            document.documentElement.dataset.theme =
              document.documentElement.dataset.theme === "dark"
                ? "light"
                : "dark";
          }}
        >
          Alternar tema
        </Button>
        <h1>
          {!status
            ? "Acesso ao FlowCheck"
            : mode === "setup"
              ? "Configurar primeiro acesso"
              : mode === "login"
                ? "Entrar"
                : "Alterar senha"}
        </h1>
        {notice && <p role="status">{notice}</p>}
        {error && <p role="alert">{error}</p>}
        {status && (
          <form
            key={mode}
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              void run(async () => {
                const body = Object.fromEntries(data) as Record<string, string>;
                if (mode === "setup") body.challenge = status.challenge!;
                if (mode === "password") {
                  const issue = passwordIssue(body.password, body.confirmation);
                  if (issue) throw Error(issue);
                }
                await auth(mode, body);
                if (mode === "password")
                  notify("Senha alterada. Entre com a nova senha.");
                if (mode === "setup")
                  notify("Conta criada. Entre com suas credenciais.");
                show(false);
                setChange(false);
                await refresh();
              });
            }}
          >
            {mode === "setup" && (
              <p>Crie o superadministrador desta instalação.</p>
            )}
            {mode !== "password" ? (
              <label>
                Usuário
                <input
                  name="login"
                  required
                  minLength={3}
                  maxLength={80}
                  autoComplete="username"
                />
              </label>
            ) : (
              <label>
                Senha atual
                <input
                  name="current"
                  type={visible ? "text" : "password"}
                  required
                  autoComplete="current-password"
                />
              </label>
            )}
            <label>
              {mode === "password" ? "Nova senha" : "Senha"}
              <input
                name="password"
                type={visible ? "text" : "password"}
                required
                minLength={mode === "login" ? 1 : 6}
                maxLength={128}
                autoComplete={
                  mode === "login" ? "current-password" : "new-password"
                }
              />
            </label>
            {mode === "password" && (
              <label>
                Confirme a nova senha
                <input
                  name="confirmation"
                  required
                  type={visible ? "text" : "password"}
                  autoComplete="new-password"
                  maxLength={128}
                />
              </label>
            )}
            <Button variant="ghost" onClick={() => show(!visible)}>
              {visible ? "Ocultar senha" : "Exibir senha"}
            </Button>
            {status.member?.forced === 1 && (
              <p>Troque a senha temporária para continuar.</p>
            )}
            {mode !== "login" && <small>Use pelo menos 6 caracteres.</small>}
            <Button disabled={busy} type="submit">
              {mode === "setup"
                ? "Criar superadministrador"
                : mode === "login"
                  ? "Entrar"
                  : "Salvar senha"}
            </Button>
            {status.member?.forced === 1 && (
              <Button
                disabled={busy}
                variant="outline"
                onClick={() =>
                  void run(async () => {
                    await auth("logout", {});
                    show(false);
                    setChange(false);
                    await refresh();
                  })
                }
              >
                Cancelar e voltar ao login
              </Button>
            )}
            {change && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  show(false);
                  setError("");
                  setChange(false);
                }}
              >
                Voltar
              </Button>
            )}
          </form>
        )}
      </section>
    </main>
  );
}
