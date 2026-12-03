# Build Windows x64

Ambiente observado em 02/12/2026: Windows 10 build 19045 x64, Node 24.22.3, pnpm 11.25.0 e Git 2.56.0.windows.4. node:sqlite abriu SQLite 3.54.1 em memória. npm, MSBuild e compilador C++ não localizados no PATH. Cache padrão do Playwright ausente.

Na Fase 01, fixar versões, criar manifesto privado e workspace pnpm, gerar lockfile e testar instalação congelada. Preparar o Chromium de testes e binários Electron/Forge no ambiente de build. Avaliar ferramentas nativas apenas se o driver exigir. Compilar web, API e bootstrap desktop. Incluir migrations e ativos locais. Empacotar x64 com Electron Forge e gerar Setup.exe via Squirrel.Windows. Registrar comandos efetivamente validados e SHA-256.

Em perfil Windows limpo, instalar offline, iniciar sem Node externo, conferir SQLite no processo empacotado e reiniciar. Atualizar sobre a versão anterior e verificar recuperação após falha. Build e desinstalador devem atuar apenas nos binários, preservando a raiz HML. Registrar avisos de pacote sem assinatura. A distribuição beta é local.
