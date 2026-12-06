# Especificação funcional do FlowCheck

Referência funcional das fases seguintes. Usar dados fictícios no desenvolvimento e na homologação inicial. Toda contagem operacional deriva de registros persistidos.

## MVP local

O instalador Windows x64 distribui o aplicativo para uso offline. Atualizações, compilações e desinstalação preservam os dados de HML fora da pasta do executável.

Cadastro e inativação de empresas, filiais, departamentos e colaboradores com histórico preservado. Autenticação local, múltiplos papéis atribuídos por empresa, filial e departamento. Superadministrador gerencia organizações. Administrador empresarial gerencia cadastros e acessos em seu escopo. Gestor publica e distribui procedimentos. Executor responde atividades. Aprovador decide sobre envios. Auditor consulta histórico autorizado. O acesso operacional do superadministrador exige atribuição explícita.

Processos contêm seções e itens ordenados. Publicação fixa a versão. Alterações criam rascunho. Cada execução mantém versão, responsável, prazo, respostas e histórico. Estados previstos: pendente, em andamento, em aprovação, devolvida, concluída e cancelada. Validar itens e evidências exigidos antes do envio. Devolução exige motivo. Na aprovação independente, bloquear autoaprovação e manter pendência visível ao gestor enquanto faltar outro aprovador elegível. Permitir atribuição auditada a outro aprovador habilitado.

Registrar evidências por execução ou resposta, decisões por etapa e não conformidades avulsas ou derivadas de respostas. Plano corretivo contém ações, responsáveis, prazos e evidências. Encerramento exige ações obrigatórias concluídas e validação autorizada. Biblioteca permite copiar modelos para rascunhos independentes. Auditoria registra alterações e decisões. Administrador autorizado pode gerar e restaurar backup completo.

### Construtor e evolução incremental


Preservar os seguintes tipos de campos no escopo funcional:

- Confirmação.
- Sim ou não.
- Conforme ou não conforme.
- Texto curto.
- Texto longo.
- Número inteiro.
- Número decimal.
- Valor monetário.
- Temperatura.
- Data.
- Horário.
- Seleção única.
- Seleção múltipla.
- Fotografia.
- Anexo de documento.
- Confirmação eletrônica simples.

Cada etapa deverá permitir configurações de obrigatoriedade, instruções, justificativas, evidências, limites de valores, não aplicabilidade, condições de exibição e geração de não conformidades.

A implementação poderá ser incremental, mas todos os tipos e regras deverão constar na documentação funcional.

Primeiro incremento: confirmação, sim ou não, texto curto, inteiro e seleção única, com instruções e obrigatoriedade. As demais opções são funcionalidades posteriores ao primeiro incremento e integram o escopo funcional. A confirmação eletrônica simples registra usuário, horário e versão confirmada. Condições devem referenciar itens anteriores, e respostas ocultas não satisfazem regras de evidência ou de não conformidade. Registrar motivo de não aplicabilidade quando exigido.

### Agenda


Preservar as seguintes periodicidades no escopo do produto:

- Sob demanda.
- Diária.
- Semanal.
- Quinzenal.
- Mensal.
- Trimestral.
- Semestral.
- Anual.
- Personalizada.



Começar com sob demanda, diária, semanal e mensal. Acrescentar as demais periodicidades nos incrementos posteriores. A convenção de cálculo quinzenal será definida pelo proprietário antes da implementação. Se o dia não existir, usar o último dia do mês e manter a âncora original no mês seguinte. Alterações de regra, responsável e versão valem prospectivamente, com histórico de vigência. Inativação interrompe ocorrências futuras. Na retomada, considerar o período em que a agenda esteve ativa, selecionar responsável e versão vigentes na data prevista e preservar o prazo original. Processar lotes com cursor persistido e unicidade por agenda e instante previsto. A geração ocorre ao abrir a aplicação e enquanto estiver em execução.

### Consultas, indicadores e exportação

Agenda por período e responsável. Central de notificações para atribuições, prazos e decisões, com leitura individual e deduplicação. Aplicar escopo de acesso e filtros a tela, CSV e PDF. Exportar CSV no primeiro incremento e PDF no seguinte. Para o conjunto filtrado por prazo no período, contar execuções distintas: pendentes = abertas, atrasadas = abertas com prazo anterior ao instante da consulta, concluídas = estado concluído. Aprovações pendentes = solicitações aguardando decisão. NC abertas = registros sem encerramento. Cumprimento de prazo (%) = 100 × concluídas até o prazo / concluídas com prazo. Exibir “sem base” quando o denominador for zero. Excluir canceladas das métricas operacionais.

### Experiência de uso


Nome: FlowCheck.

Slogan: Controle. Padronize. Evolua.

Idioma: português brasileiro.

Tipografia: Inter, distribuída localmente com a aplicação.

Paleta:

- Azul primário: #2563EB.
- Azul escuro: #0B1220.
- Verde: #22C55E.
- Amarelo: #F59E0B.
- Vermelho: #EF4444.
- Branco: #FFFFFF.
- Cinza claro: #F8FAFC.

Prever:

- Modo claro e escuro.
- Menu lateral recolhível.
- Cabeçalho.
- Breadcrumbs.
- Central de notificações.
- Menu de perfil.
- Cards de indicadores.
- Tabelas com filtros.
- Paginação.
- Estados de carregamento.
- Estados vazios.
- Tratamento visual de erros.
- Responsividade.
- Acessibilidade.

A aplicação deverá possuir aparência profissional de software empresarial.

Validar navegação por teclado, foco visível, rótulos de campos, contraste e mensagens de erro associadas aos controles.

## Funcionalidades posteriores

Completar a matriz de campos, condições, recorrências e PDF descrita acima, mantendo rastreabilidade no roadmap até a homologação de cada incremento.

## Evolução para produção

Avaliar PostgreSQL, hospedagem web, distribuição assinada e operação multiusuário em infraestrutura gerenciada mediante novo planejamento. Cobranças, integrações externas e IA estão fora da etapa aprovada.

## ERP modular · etapa de usuários

Dashboard de usuários para contas com consulta. Demais contas visualizam os próprios dados. Gerente, Colaborador e Auditor são perfis iniciais. Aguardar etapas específicas para OWNER, login administrativo separado, administradores internos adicionais, unidades e empresas, licenciamento, estoque, financeiro, compras e vendas, NF-e, NFS-e, relatórios empresariais, Inspector e complementos.
