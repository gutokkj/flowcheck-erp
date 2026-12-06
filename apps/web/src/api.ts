import type { Diagnostics } from "../../../packages/contracts/src/index";

declare global {
  interface Window {
    flowcheck?: { openDirectory(kind: "data" | "logs"): Promise<void> };
  }
}

function devAccess() {
  if (!import.meta.env.DEV) return null;
  const key = "flowcheck-dev-access";
  const candidate = new URLSearchParams(window.location.hash.slice(1)).get(
    "access",
  );
  if (candidate) {
    sessionStorage.setItem(key, candidate);
    history.replaceState(null, "", location.pathname + location.search);
  }
  return sessionStorage.getItem(key);
}

const access = devAccess();

async function request(path: string, method: "GET" | "POST") {
  const response = await fetch("/api/v1/" + path, {
    method,
    cache: "no-store",
    headers: access ? { "X-FlowCheck-Access": access } : {},
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error(
        "Acesso local negado. Reabra a aplicação pelo inicializador autorizado.",
      );
    }
    throw new Error(
      "A API não conseguiu atender à solicitação. Tente atualizar novamente.",
    );
  }
  return response;
}

export async function readDiagnostics(): Promise<Diagnostics> {
  return (await request("diagnostics", "GET")).json();
}

export async function createProbe() {
  await request("persistence", "POST");
}
export async function auth(action: string, body?: Record<string, unknown>) {
  const r = await fetch("/api/v1/auth/" + action, {
    method: body ? "POST" : "GET",
    cache: "no-store",
    headers: {
      ...(access ? { "X-FlowCheck-Access": access } : {}),
      ...(body
        ? { "Content-Type": "application/json", "X-FlowCheck-Action": "1" }
        : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) {
    const problem = await r.json().catch(() => ({}));
    throw Error(problem.error || "Acesso local negado.");
  }
  return r.json();
}
