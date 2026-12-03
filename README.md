# FlowCheck

Controle. Padronize. Evolua.

Gestão local de processos empresariais em Windows x64. A Fase 00 entrega a especificação. Os comandos de instalação e execução serão registrados quando validados na Fase 01.

## Guia do projeto

- [PROJECT_STATUS](docs/PROJECT_STATUS.md)
- [PRODUCT](docs/PRODUCT.md)
- [ARCHITECTURE](docs/ARCHITECTURE.md)
- [DATABASE](docs/DATABASE.md)
- [ROADMAP](docs/ROADMAP.md)
- [SECURITY](docs/SECURITY.md)
- [TESTING](docs/TESTING.md)
- [BUILD_WINDOWS](docs/BUILD_WINDOWS.md)
- [DECISIONS](docs/DECISIONS.md)

Raiz oficial `D:\ProjetosFlowCheck`. Gerenciador previsto: pnpm 11.25.0. O primeiro manifesto privado fixará o gerenciador e o primeiro install produzirá o pnpm-lock.yaml para versionamento.

## Fundação 0.1.0

Em Windows x64, disponibilize Node 24.22.3 e pnpm 11.25.0 no PATH. Na raiz execute pnpm install --frozen-lockfile, pnpm exec install-electron e pnpm build. Use pnpm dev para o navegador, pnpm desktop para Electron DEV e pnpm make para gerar o instalador. Verificações: pnpm typecheck, pnpm lint, pnpm test, pnpm test:web e pnpm test:desktop (este último após empacotar). Para Playwright, prepare Chromium com pnpm exec playwright install chromium.
