# Deploy — GitHub + Cloudflare Pages

## 1. Repositório no GitHub

    git init
    git add .
    git commit -m "Operação Resgate: base do jogo"
    git branch -M main
    git remote add origin https://github.com/SEU-USUARIO/operacao-resgate.git
    git push -u origin main

O `.gitignore` já exclui `node_modules/`, `dist/`, `.env` e os arquivos locais do Wrangler.

## 2. Cloudflare Pages (integração Git — recomendado)

1. Painel do Cloudflare → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Autorize o GitHub e selecione o repositório.
3. Configurações de build:

| Campo | Valor |
|---|---|
| Production branch | `main` |
| Framework preset | `None` (ou `Vite`) |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Environment variables | `NODE_VERSION = 20` e, opcionalmente, `VITE_API_URL = https://…workers.dev` |

4. **Save and Deploy**. O site fica em `https://<projeto>.pages.dev`.
5. Cada `push` na `main` publica em produção. Pull requests ganham uma URL de prévia automática.

O build gera um único `dist/index.html`, com JS, CSS e imagens embutidos, mais o `_headers`. Por isso a hospedagem é totalmente estática, sem servidor.

## 3. Domínio próprio

No projeto do Pages, vá em **Custom domains** → **Set up a custom domain** e siga as instruções de DNS. O HTTPS é automático.

## 4. Alternativa: deploy pelo GitHub Actions

Use se preferir controlar o build no GitHub, **em vez da** integração Git do passo 2. Não use as duas ao mesmo tempo.

1. Renomeie `.github/workflows/deploy.yml.example` para `deploy.yml`.
2. Em GitHub → Settings → Secrets and variables → Actions, crie:
   - **Secrets:** `CLOUDFLARE_API_TOKEN` (permissão *Cloudflare Pages: Edit*) e `CLOUDFLARE_ACCOUNT_ID`.
   - **Variable** (opcional): `VITE_API_URL`.
3. Crie o projeto no Pages uma vez, com o nome `operacao-resgate`, ou ajuste `--project-name` no workflow.

## 5. Checklist de publicação

- [ ] `npm run build` roda sem erros localmente.
- [ ] `npm run preview` abre e o jogo inicia (menu → garagem → missão).
- [ ] O Worker está publicado (opcional) e `VITE_API_URL` está configurada no Pages.
- [ ] `ALLOWED_ORIGIN` do Worker aponta para o domínio do jogo.
- [ ] O título e a descrição no `index.html` estão atualizados para o seu jogo.

## 6. Tamanho e desempenho do arquivo

- O `index.html` final tem cerca de 5 MB (cerca de 3,7 MB comprimido), quase tudo arte.
- Para reduzir:
  - Recomprima os `.jpg` de `src/assets/` (qualidade 80 a 85 já basta).
  - Ou tire o `vite-plugin-singlefile` do `vite.config.ts`, para as imagens irem como arquivos separados com cache longo.
