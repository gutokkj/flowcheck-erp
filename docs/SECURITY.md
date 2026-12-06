# Segurança local

No primeiro acesso, vincular o assistente a segredo aleatório de uso único entregue à janela pelo processo local confiável, com expiração e criação transacional do primeiro superadministrador. Não distribuir credenciais padrão. Usar scrypt com salt aleatório por senha e parâmetros versionados. Limitar tentativas. Sessões opacas com expiração, rotação, revogação no logout e ao desativar conta. Nome de cookie exclusivo por ambiente e instância. Cookie HttpOnly e SameSite estrito. Validar Host, origem exata e token CSRF nas mutações. Escutar apenas em 127.0.0.1.

Cada operação, consulta, download e exportação exige autorização na API por papel e escopo. Separar administração da plataforma de acesso operacional. Auditar alterações de acesso e decisões sem registrar senhas ou tokens. Renderer com sandbox, isolamento de contexto e Node desabilitado. Restringir navegação, IPC e política de conteúdo à aplicação. Usar instância desktop única por ambiente.

Aplicar limites e validação de tipo e conteúdo dos anexos, nomes internos e permissões de arquivo do perfil Windows. Restringir acesso a backup completo à administração autorizada da instalação. Usuários privilegiados do Windows conseguem ler ou alterar arquivos locais e contornar controles da aplicação, inclusive auditoria. Usar exclusivamente dados fictícios em DEV e homologação inicial.
A exportação e a restauração integrais exigem permissão explícita de manutenção da instalação, independente dos papéis empresariais.

## Autenticação local em DEV

O canal técnico autoriza a obtenção do desafio de primeiro acesso, válido por dez minutos. A configuração grava o administrador e a auditoria em transação, com selo exclusivo em config/access.json. Divergência do selo exige revisão manual. A API exige credencial técnica e cabeçalho de ação nos POST de autenticação. Sessões usam cookie HttpOnly SameSite=Strict específico da instância, digest SHA-256 no banco e validade de uma hora. Logout revoga a sessão e troca de senha revoga todas as sessões do usuário. A verificação de papel limita os endpoints técnicos ao superadministrador. Senhas de 6 a 128 caracteres usam scrypt com salt aleatório por gravação. Cinco erros consecutivos bloqueiam novas tentativas na instalação por 15 minutos.

## Rotina de usuários

A conta principal (id 1) é protegida. Apenas o administrador e gerentes com consulta expressa podem listar dados. Incluir, alterar, redefinir senhas, inativar ou reativar e delegar são ações distintas. A delegação exige poderes equivalentes sobre o alvo e cada permissão atribuída. Alterações administrativas revogam sessões. Senhas iniciais e redefinidas exigem troca antes do acesso à rotina. Cada usuário pode alterar sua própria senha. O diagnóstico é exclusivo da administração.

A permissão Redefinir senhas exige concessão explícita a gerentes, inclusive aos que já possuíam Alterar. A troca exige senha atual válida, nova senha diferente e confirmação correspondente. Cancelar a troca obrigatória encerra a sessão restrita. A confirmação da troca revoga todas as sessões da conta.
