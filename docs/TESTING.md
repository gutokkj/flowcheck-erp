# Testes e homologação

Vitest cobre autorização, estados, campos, fórmulas, fusos, datas inexistentes e retomada com relógio controlado. Integração usa Fastify.inject, SQLite real temporário, migrations antigas e arquivos sintéticos. Incluir referências cruzadas entre empresas, concorrência, falhas parciais e recuperação. Playwright cobre login, publicação, execução, aprovação e exportação no navegador. Smoke desktop verifica processo, porta e persistência no pacote.

Criar raiz temporária exclusiva com marcador por suíte. Injetar TEST explicitamente em todos os subprocessos. Antes de abrir, migrar ou limpar, resolver caminho real, rejeitar links ou junções que escapem da raiz e exigir marcador. Falhar se o ambiente estiver ausente nos testes. Executar testes de instalador em perfil descartável isolado de HML. Testar o bloqueio de caminhos protegidos com diretórios simulados.

Ao concluir cada incremento, executar lint, tipos e suítes aplicáveis. Registrar comandos, versões, resultados e falhas. Para homologação manual, instalar beta, abrir HML, cadastrar dados fictícios, seguir jornadas da fase e registrar esperado, observado e versão. Atualizar e conferir persistência. A decisão final de negócio pertence ao proprietário.

## Homologação manual de 02/12/2026

Responsável pela execução e aprovação: proprietário do produto. Resultado em HML: 16 critérios aprovados, zero reprovações.

| Critérios avaliados | Resultado |
|---|---|
| Instalação, inicialização, identidade visual e versão 0.1.0 | 4 aprovados |
| Modo claro, modo escuro e persistência do tema escolhido | 3 aprovados |
| Ambiente HML, comunicação com a API local e identificação de SQLite e migration | 3 aprovados |
| Gravação sintética, persistência após reinicialização e funcionamento sem internet | 3 aprovados |
| Abertura da pasta de dados, existência de flowcheck.db e abertura da pasta de logs | 3 aprovados |

Instalador homologado: SHA-256 EB3582CC34E493E4943A1B8181BFF1E2DB25C7F5BCD29C82C8C85EE4B6ABE990. Hash reconferido no registro da homologação.

## Verificações preliminares da Fase 02A

pnpm test:web passou nos dois cenários (2,4 s). Prova adicional em raiz TEST exclusiva: criar banco, gravar registro, fechar API, copiar banco íntegro para backups, simular arquivo operacional truncado a zero bytes e reabrir. Resultado: API iniciou, diagnóstico íntegro, registro ausente. A prova injeta a condição de falha e não demonstra que o Squirrel cause truncamento. Atualização e desinstalação ponta a ponta ainda pendentes.

## BUG-001

9 testes Vitest, 2 Playwright web, tipos, lint e build aprovados. Smoke do executável anterior aprovado separadamente. As cinco variantes de falha comparam os bytes do banco (ou sua ausência) antes e após a abertura recusada e após tentativa com backup inválido. Depois de restaurar o snapshot identificado e reabrir, lastProbe() deve ser igual ao objeto original, incluindo UUID e createdAt.

Recuperação offline em DEV: fechar todos os processos FlowCheck, executar pnpm build e node scripts/recuperar.mjs DEV nome-do-snapshot.db --confirmar. Usar snapshot autônomo da mesma instalação dentro de backups. O diretório anterior, incluindo auxiliares, fica em evidencia-<UUID>. Uma interrupção durante a troca mantém o estado recuperando. Repetir a operação explicitamente após verificar os arquivos. Backup sem identidade comprovável, identificação ilegível ou ausência de snapshot compatível exige análise manual.

## Validação técnica 0.1.1

pnpm test:desktop abriu o executável 0.1.0 arquivado, gravou um registro em TEST e abriu o executável 0.1.1 sobre o mesmo perfil sintético. A comparação integral passou para id 771e70bf-6548-4cf9-9808-6999bd503ce9 e createdAt 2026-12-03T01:59:55.210Z. O diagnóstico confirmou TEST e a raiz exclusiva nas duas versões. node --test tests/e2e/installation-interruption.mjs aprovou três interrupções de subprocesso: após criar a identificação inicial, antes de confirmar a adoção e depois de retirar o banco ativo durante a recuperação. A inicialização normal foi bloqueada nas três. A recuperação autorizada nos dois casos com dados preservou o objeto integral e o UUID da instalação. Lint e tipos aprovados. A interrupção durante adoção cobre a etapa de dados da atualização. Atualização, interrupção do instalador Squirrel e desinstalação reais aguardam perfil Windows descartável.

## 0.1.1-dev · homologação do proprietário

BUG-001 corrigido e homologado em DEV: 10 critérios aprovados, zero reprovações. Validados início, versão e ambiente, API e SQLite, diretório de dados, installation.json, gravação sintética, reinício, persistência da identidade e do registro e preservação do aplicativo 0.1.0 instalado. Continuam pendentes as provas de distribuição em perfil descartável e Windows limpo.
