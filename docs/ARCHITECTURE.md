# Arquitetura

Monorepo pnpm. Estrutura planejada:

- apps/web — React, TypeScript, Vite, Tailwind e shadcn/ui. Ativos e Inter locais.
- apps/api — Fastify serve o build e /api/v1 na mesma origem. Proxy local do Vite em DEV.
- apps/desktop — Electron inicia uma única instância, supervisiona a API em processo separado, aguarda prontidão em porta dinâmica de 127.0.0.1 e encerra o processo ao sair.
- packages/domain — casos de uso, regras e interfaces de repositório.
- packages/contracts — schemas compartilhados de requisição e resposta.
- packages/persistence-sqlite — SQL, migrations e transações.
- packages/storage-local — arquivos, hashes, snapshot e recuperação.
- tests/e2e e tests/fixtures — jornadas e dados sintéticos.

A web usa HTTP e funciona independentemente do Electron. O domínio desconhece drivers e frameworks. O adaptador SQL concentra diferenças para futura adoção de PostgreSQL. Forge consome o build web pronto.

Separação obrigatória dos ambientes

Estabelecer três ambientes independentes:

DEV: desenvolvimento.

TEST: testes automatizados.

HML: homologação manual através do aplicativo instalado.

Proposta de armazenamento:

- DEV: %APPDATA%\FlowCheck-Dev
- TEST: diretório temporário exclusivo por execução ou suíte.
- HML: %APPDATA%\FlowCheck

Resolver os caminhos dinamicamente conforme o ambiente Windows.

Os testes automatizados jamais deverão acessar, limpar ou modificar o banco de homologação.

O banco de homologação deverá permanecer preservado durante atualizações, novas compilações e desinstalação do aplicativo.
