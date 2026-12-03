# Situação do FlowCheck em 02/12/2026

Fase 00 registrada no commit 2be8674, tag v0.0.1. Fase 01 com homologação manual aprovada pelo proprietário (16/16) e fechamento técnico pendente. A tag v0.1.0-hml identifica esse marco. Critérios e hash em [TESTING.md](TESTING.md).

## Revisão técnica

- Segurança local: a API verifica Host, Origin quando presente e credencial técnica nos endpoints protegidos. O Electron restringe navegação e IPC. Manter os testes de acesso negado na regressão.
- Isolamento: TEST exige raiz temporária marcada, verifica caminhos e rejeita redirecionamentos. O smoke usa TEST. Toda prova de atualização ou desinstalação deverá usar um perfil descartável com dados sintéticos.
- Integridade: migrations têm checksum e transação, com backup prévio ao migrar banco existente. Falta demonstrar a recuperação completa após atualização interrompida e a preservação dos dados na atualização e desinstalação.
- Empacotamento: aprovação offline na máquina do proprietário e smoke anterior do executável com reinício. Pendente instalação offline em Windows x64 limpo, sem Node ou ferramentas de desenvolvimento. Não há evidência de execução dessa prova em ambiente adequado.
- Regressão: quatro testes Vitest, smoke desktop, tipos, lint e build aprovados anteriormente. Resultado da suíte web Playwright ainda sem confirmação registrada.

Para fechar tecnicamente a fase, registrar as provas pendentes e resolver falhas impeditivas eventualmente encontradas. A Fase 02 depende de autorização expressa do proprietário.

## Fase 02A · avanço interrompido

Playwright web aprovado (2/2). Na prova de recuperação em TEST, a API reinicializou silenciosamente um arquivo de banco existente com zero bytes. O diagnóstico informou banco íntegro e o registro sintético anterior desapareceu da base ativa, apesar de haver cópia válida. Corrigir a distinção entre instalação nova e base danificada antes de disponibilizar o primeiro acesso. Permanecem pendentes atualização e desinstalação reais em perfil descartável e instalação em Windows limpo.

## BUG-001 · correção em DEV

A abertura distingue ausência, truncamento, corrupção, divergência de identidade e operações interrompidas antes de liberar a API. A instalação possui UUID externo e interno. Estados pendentes bloqueiam a abertura. A adoção do esquema 0.1.0 exige validação e produz snapshot identificado. A Fase 02A permanece suspensa até autorização. Pendem homologação do fluxo corrigido e provas de atualização/desinstalação em perfil descartável e instalação em Windows limpo.

## Versão corretiva 0.1.1

Executável e instalador gerados. Homologação técnica do BUG-001 aprovada na adoção entre executáveis e nas interrupções do fluxo de dados. Para homologação manual DEV, execute pnpm.cmd desktop na raiz e confira Diagnóstico, ambiente DEV e versão 0.1.1. A validação do instalador em perfil descartável e a autorização para retomar a Fase 02A continuam pendentes.

## 0.1.1-dev · homologação do proprietário

BUG-001 corrigido e homologado em DEV: 10 critérios aprovados, zero reprovações. Validados início, versão e ambiente, API e SQLite, diretório de dados, installation.json, gravação sintética, reinício, persistência da identidade e do registro e preservação do aplicativo 0.1.0 instalado. Continuam pendentes as provas de distribuição em perfil descartável e Windows limpo.
