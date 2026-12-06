# Histórico

## 2026-12-02 · Fase 00

Registrados requisitos, ambientes, arquitetura, roadmap e critérios de homologação. Inicializado o Git local com exclusões de dados e artefatos.

## 0.1.0 em homologação

Fundação React, Fastify, SQLite, diagnóstico técnico, ambientes isolados e distribuição x64 por Electron Forge.

## 0.1.0-hml · 02/12/2026

Proprietário aprovou 16 de 16 critérios manuais em HML, incluindo operação offline e persistência de dados e tema. Instalador original preservado. Instalação em Windows limpo e demais pendências técnicas registradas em docs/PROJECT_STATUS.md.

## Verificação preliminar da Fase 02A

Suíte web aprovada. Identificada reinicialização silenciosa de banco truncado no teste de recuperação. Implementação de identidade suspensa até tratamento da falha.

## BUG-001 · DEV

Bloqueada a criação silenciosa sobre banco truncado. Adicionados identificação persistente da instalação, validação do esquema legado e recuperação offline explícita com preservação das evidências.

## 0.1.1 · validação técnica

Gerado pacote corretivo Windows x64. Artefatos 0.1.0 preservados em artefatos/0.1.0. SHA-256 do novo Setup.exe: EC06F3CE2F7BC703F5F10ED5CC233E3784F22BDA6F37260F33EE48A33951AE4C.

## 0.1.1-dev · homologação do proprietário

BUG-001 corrigido e homologado em DEV: 10 critérios aprovados, zero reprovações. Validados início, versão e ambiente, API e SQLite, diretório de dados, installation.json, gravação sintética, reinício, persistência da identidade e do registro e preservação do aplicativo 0.1.0 instalado. Continuam pendentes as provas de distribuição em perfil descartável e Windows limpo.

## Fase 02A · DEV

Primeiro acesso protegido, superadministrador, login, logout, identificação no cabeçalho e alteração de senha. Migration 002_identidade com usuários, papéis, sessões, auditoria e limitação persistente de tentativas.

## 06/12/2026 · 02A DEV

Cadastro e pesquisa de usuários, concessões por rotina, troca obrigatória, proteção administrativa, dashboard e conta pessoal. Pacote Windows x64 exclusivo de desenvolvimento em out/FlowCheck-Dev-win32-x64.

## Fase 02A · BUG-002

Mínimo de seis caracteres, confirmação de nova senha, cancelamento com logout restrito, mensagens de validação, confirmação de operações críticas e permissão independente para redefinir senhas. Atualizado o pacote DEV x64.

## 06/12/2026 · Fase 02A encerrada em DEV · 0.1.1

O proprietário confirmou a interface de login corrigida e o acesso do Colaborador. BUG-002 encerrado após adequar o mínimo de 12 para 6 caracteres e validar a troca obrigatória até o novo login. Os testes de regressão do BUG-001 passaram em TEST.
