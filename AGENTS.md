# Orientações para agentes

## Projeto e comandos

- Portfólio em React, TypeScript e Vite, publicado no GitHub Pages.
- `npm test`: executa os testes de rotas.
- `npm run build`: verifica TypeScript e gera o site estático.
- `npm run verify`: valida as páginas e referências do build.
- `npm run preview`: serve localmente o build para conferência.
- O base configurado em `vite.config.ts` é `/portfolio/`; preserve-o em rotas e assets.
- `scripts/generate-pages.mjs` pré-renderiza páginas e metadados; `scripts/verify-build.mjs` valida o resultado.

## Conteúdo e manutenção

- `src/content.ts` é a fonte de projetos, cases e grupos de stack.
- Não invente datas, métricas, resultados ou estágios sem confirmação de Cristian.
- Preserve a distinção entre demonstração pública e piloto ou aplicação real.
- Consulte `docs/content-sources.md` para fontes e limites editoriais.
- Siga `docs/maintenance.md` para rotas, imagens, contribuição e changelog.
- Ao alterar rotas ou metadados, mantenha a geração e a verificação do build coerentes com a mudança.
- Para imagens autorizadas, siga o guia e use `scripts/prepare-image.mjs`.
- Consulte `CHANGELOG.md` e combine alterações de versão com Cristian, salvo autorização existente.
- Não acione `.github/workflows/pages.yml` apenas para obter um check de PR: ele publica o site.
