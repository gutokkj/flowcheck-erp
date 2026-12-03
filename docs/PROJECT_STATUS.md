# Situação do FlowCheck em 02/12/2026

Fase 00 registrada no commit 2be8674, tag v0.0.1. Fase 01 com homologação manual aprovada pelo proprietário (16/16) e fechamento técnico pendente. A tag v0.1.0-hml identifica esse marco. Critérios e hash em [TESTING.md](TESTING.md).

## Revisão técnica

- Segurança local: a API verifica Host, Origin quando presente e credencial técnica nos endpoints protegidos. O Electron restringe navegação e IPC. Manter os testes de acesso negado na regressão.
- Isolamento: TEST exige raiz temporária marcada, verifica caminhos e rejeita redirecionamentos. O smoke usa TEST. Toda prova de atualização ou desinstalação deverá usar um perfil descartável com dados sintéticos.
- Integridade: migrations têm checksum e transação, com backup prévio ao migrar banco existente. Falta demonstrar a recuperação completa após atualização interrompida e a preservação dos dados na atualização e desinstalação.
- Empacotamento: aprovação offline na máquina do proprietário e smoke anterior do executável com reinício. Pendente instalação offline em Windows x64 limpo, sem Node ou ferramentas de desenvolvimento. Não há evidência de execução dessa prova em ambiente adequado.
- Regressão: quatro testes Vitest, smoke desktop, tipos, lint e build aprovados anteriormente. Resultado da suíte web Playwright ainda sem confirmação registrada.

Para fechar tecnicamente a fase, registrar as provas pendentes e resolver falhas impeditivas eventualmente encontradas. A Fase 02 depende de autorização expressa do proprietário.
