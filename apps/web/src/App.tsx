import { Directory } from "./Directory";
import type { Member } from "../../../packages/contracts/src/users";
import { useEffect, useState, type ReactNode } from "react";
import {
  Activity,
  ArrowUpRight,
  Blocks,
  BookOpen,
  Check,
  CheckCheck,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Copy,
  Cpu,
  Database,
  Folder,
  HardDrive,
  LayoutDashboard,
  LoaderCircle,
  LockKeyhole,
  Monitor,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sun,
  Users,
} from "lucide-react";
import { Button } from "./components/ui/button";
import { createProbe, readDiagnostics } from "./api";
import type { Diagnostics } from "../../../packages/contracts/src/index";

const links = [
  ["Dashboard", LayoutDashboard],
  ["Usuários", Users],
  ["Perfis", ShieldCheck],
  ["Permissões", LockKeyhole],
  ["Minha conta", BookOpen],
  ["Configurações", Settings],
  ["Diagnóstico", Activity],
] as const;
function Panel({
  title,
  icon,
  children,
}: {
  title: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="panel">
      <h2>
        {icon}
        {title}
      </h2>
      {children}
    </section>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="info-row">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function localTime(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "medium",
  }).format(new Date(value));
}

export function App({
  account,
  member,
  change,
}: {
  account: ReactNode;
  member: Member;
  change: () => void;
}) {
  const [page, navigate] = useState("Dashboard");
  const [collapsed, setCollapsed] = useState(() => window.innerWidth <= 760);
  const [dark, setDark] = useState(() =>
    document.documentElement.dataset.theme
      ? document.documentElement.dataset.theme === "dark"
      : matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const [data, setData] = useState<Diagnostics | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function refresh() {
    setLoading(true);
    setNotice("");
    setError("");
    try {
      setData(await readDiagnostics());
    } catch (err) {
      setData(null);
      setError(
        err instanceof Error ? err.message : "Falha ao consultar a API.",
      );
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    if (page === "Diagnóstico") void refresh();
  }, [page]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);

  async function action(task: () => Promise<unknown>, message: string) {
    setWorking(true);
    setNotice("");
    try {
      await task();
      setNotice(message);
    } catch (err) {
      setNotice(
        err instanceof Error ? err.message : "A ação não pôde ser concluída.",
      );
    } finally {
      setWorking(false);
    }
  }

  const busy = loading || working;
  return (
    <div className={"shell " + (collapsed ? "collapsed" : "expanded")}>
      <a className="skip" href="#content">
        Ir para o conteúdo
      </a>
      <aside className="sidebar">
        <div className="brand">
          <span className="brandmark">
            <CheckCheck size={25} />
          </span>
          <span className="nav-label">FlowCheck</span>
        </div>
        <p className="brand-slogan nav-label">Controle. Padronize. Evolua.</p>
        <nav aria-label="Módulos">
          {links
            .filter(([label]) =>
              label === "Diagnóstico"
                ? member.id === 1
                : ["Usuários", "Perfis", "Permissões"].includes(label)
                  ? member.grants.includes("Consultar")
                  : true,
            )
            .map(([label, Icon]) => (
              <button
                key={label}
                aria-label={label}
                title={label}
                className={"nav-item " + (page === label ? "active" : "")}
                onClick={() => navigate(label)}
              >
                <Icon size={18} />
                <span className="nav-label">{label}</span>
              </button>
            ))}
        </nav>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <Button
            variant="ghost"
            aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          </Button>
          <nav aria-label="Caminho de navegação" className="breadcrumb">
            <span>Sistema</span>
            <ChevronRight size={13} />
            <strong>{page}</strong>
          </nav>
          <div className="header-actions">
            {account}

            <Button
              variant="ghost"
              aria-label={dark ? "Ativar modo claro" : "Ativar modo escuro"}
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun /> : <Moon />}
            </Button>
          </div>
        </header>
        <main id="content" tabIndex={-1}>
          {page !== "Diagnóstico" ? (
            <Directory
              key={page}
              page={page}
              me={member}
              change={change}
              theme={() => setDark(!dark)}
            />
          ) : (
            <>
              <div className="page-title">
                <div>
                  <h1>Diagnóstico do sistema</h1>
                  <p>Conexão, armazenamento e informações desta instalação.</p>
                </div>
                <Button onClick={() => void refresh()} disabled={busy}>
                  <RefreshCw className={loading ? "spin" : ""} />
                  Atualizar diagnóstico
                </Button>
              </div>
              {loading && (
                <p role="status" className="feedback">
                  <LoaderCircle className="spin" />
                  Consultando a instalação…
                </p>
              )}
              {error && (
                <p role="alert" className="feedback failure">
                  <CircleAlert />
                  {error}
                </p>
              )}
              {data && (
                <>
                  <section
                    aria-label="Estado da instalação"
                    className="summary"
                  >
                    <div className="summary-icon">
                      <Activity size={33} />
                    </div>
                    <div>
                      <span className="kicker">API LOCAL</span>
                      <h2>Conexão {data.apiStatus}</h2>
                    </div>
                    <div className="summary-detail">
                      <span>Ambiente</span>
                      <strong>
                        <Blocks size={15} />
                        {data.environment}
                      </strong>
                    </div>
                    <div className="summary-detail">
                      <span>Banco de dados</span>
                      <strong>
                        <CircleCheck size={16} />
                        {data.databaseStatus}
                      </strong>
                    </div>
                  </section>
                  <div className="panels">
                    <Panel title="Ambiente de execução" icon={<Cpu />}>
                      <dl>
                        <InfoRow
                          label="Aplicação"
                          value={"FlowCheck " + data.version}
                        />
                        <InfoRow label="Sistema operacional" value={data.os} />
                        <InfoRow
                          label="Arquitetura"
                          value={data.architecture}
                        />
                        <InfoRow
                          label="Electron"
                          value={data.electronVersion ?? "Execução web"}
                        />
                        <InfoRow label="Node.js" value={data.nodeVersion} />
                        <InfoRow
                          label="Porta da API"
                          value={String(data.port)}
                        />
                        <InfoRow
                          label="Inicialização"
                          value={localTime(data.startedAt)}
                        />
                      </dl>
                    </Panel>
                    <Panel title="Armazenamento local" icon={<HardDrive />}>
                      <dl>
                        <InfoRow label="SQLite" value={data.sqliteVersion} />
                        <InfoRow
                          label="Última migration"
                          value={data.lastMigration}
                        />
                      </dl>
                      <div className="path">
                        <span>Diretório de dados</span>
                        <code>{data.dataRoot}</code>
                      </div>
                      <div className="path">
                        <span>Arquivo do banco</span>
                        <code>{data.databasePath}</code>
                      </div>
                      {window.flowcheck && (
                        <div className="folder-actions">
                          {(["data", "logs"] as const).map((kind) => (
                            <Button
                              variant="outline"
                              key={kind}
                              disabled={busy}
                              onClick={() =>
                                void action(
                                  () => window.flowcheck!.openDirectory(kind),
                                  "Diretório aberto.",
                                )
                              }
                            >
                              <Folder />
                              {kind === "data" ? "Abrir dados" : "Abrir logs"}
                              <ArrowUpRight />
                            </Button>
                          ))}
                        </div>
                      )}
                    </Panel>
                  </div>
                  <Panel title="Validação de persistência" icon={<Database />}>
                    <div className="probe">
                      <div>
                        {data.lastProbe ? (
                          <>
                            <strong>
                              <Check size={16} />
                              Registro sintético armazenado
                            </strong>
                            <p>
                              <code>{data.lastProbe.id}</code> ·{" "}
                              {localTime(data.lastProbe.createdAt)}
                            </p>
                          </>
                        ) : (
                          <>
                            <strong>Nenhum registro sintético</strong>
                            <p>
                              {data.environment === "DEV"
                                ? "Disponível na homologação técnica."
                                : "Grave uma amostra e reabra a aplicação para conferir sua persistência."}
                            </p>
                          </>
                        )}
                      </div>
                      {data.environment !== "DEV" && (
                        <Button
                          variant="outline"
                          disabled={busy}
                          onClick={() =>
                            void action(async () => {
                              await createProbe();
                              setData(await readDiagnostics());
                            }, "Registro sintético gravado.")
                          }
                        >
                          <Plus />
                          Gravar amostra
                        </Button>
                      )}
                    </div>
                  </Panel>
                  <div className="footer-actions">
                    <Monitor size={16} />
                    <span>Diagnóstico local</span>
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        void action(
                          () =>
                            navigator.clipboard.writeText(
                              JSON.stringify(data, null, 2),
                            ),
                          "Informações técnicas copiadas.",
                        )
                      }
                    >
                      <Copy />
                      Copiar informações técnicas
                    </Button>
                  </div>
                </>
              )}
              <p className="message" role="status">
                {notice}
              </p>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
