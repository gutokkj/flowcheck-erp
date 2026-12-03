# Segurança local

No primeiro acesso, vincular o assistente a segredo aleatório de uso único entregue à janela pelo processo local confiável, com expiração e criação transacional do primeiro superadministrador. Não distribuir credenciais padrão. Usar scrypt com salt aleatório por senha e parâmetros versionados. Limitar tentativas. Sessões opacas com expiração, rotação, revogação no logout e ao desativar conta. Nome de cookie exclusivo por ambiente e instância. Cookie HttpOnly e SameSite estrito. Validar Host, origem exata e token CSRF nas mutações. Escutar apenas em 127.0.0.1.

Cada operação, consulta, download e exportação exige autorização na API por papel e escopo. Separar administração da plataforma de acesso operacional. Auditar alterações de acesso e decisões sem registrar senhas ou tokens. Renderer com sandbox, isolamento de contexto e Node desabilitado. Restringir navegação, IPC e política de conteúdo à aplicação. Usar instância desktop única por ambiente.

Aplicar limites e validação de tipo e conteúdo dos anexos, nomes internos e permissões de arquivo do perfil Windows. Restringir acesso a backup completo à administração autorizada da instalação. Usuários privilegiados do Windows conseguem ler ou alterar arquivos locais e contornar controles da aplicação, inclusive auditoria. Usar exclusivamente dados fictícios em DEV e homologação inicial.
A exportação e a restauração integrais exigem permissão explícita de manutenção da instalação, independente dos papéis empresariais.
