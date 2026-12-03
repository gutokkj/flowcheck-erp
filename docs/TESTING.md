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
