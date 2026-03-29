# TODO: Edge Function para redirects dinâmicos de produto e loja

## Contexto

Durante a migração de URLs para português (branch `url`), os caminhos antigos de produto e loja foram tratados com redirects de fallback no `vercel.json`:

```json
{ "source": "/product/:slug*", "destination": "/moda-feminina", "permanent": true },
{ "source": "/store/:slug*",   "destination": "/lojas",          "permanent": true }
```

Isso evita 404s, mas não redireciona o visitante para a URL correta do produto ou da loja — apenas para a página de listagem correspondente.

## O que precisa ser feito

Implementar uma **Vercel Serverless Function** (ou Edge Function) que:

1. Recebe requisições para `/product/:uuid` (UUID antigo do produto) ou `/store/:slug` (slug antigo da loja).
2. Faz uma consulta ao Supabase para resolver o novo caminho:
   - Produto: busca `products` por `id` ou `short_id` → monta a URL `/p/:short_id/:slug`.
   - Loja: busca `seller_profiles` por `slug` → monta a URL `/loja/:slug`.
3. Responde com HTTP 301 para a URL nova correta.

## Por que não foi feito agora

Este projeto usa **Vite + React SPA**, não Next.js. O Edge Middleware do Vercel (`middleware.ts` na raiz) é suportado para projetos Next.js e frameworks que o Vercel detecta nativamente.

Para Vite puro, a abordagem correta é criar uma **Vercel Serverless Function** em `api/` (ex: `api/redirect-product.ts`), mas isso requer:
- Configurar `vercel.json` com `"functions"` ou `"routes"` apontando para a função.
- A função ter acesso à variável `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` (server-side).
- Lidar com cold starts e latência adicional para um redirect.

## Quando implementar

Implementar quando:
- O tráfego de URLs antigas (`/product/*`, `/store/*`) for mensurável no Google Search Console ou Analytics.
- Houver links externos (backlinks, redes sociais) apontando para as URLs antigas que valham a pena preservar com redirect preciso.

## Referências

- [Vercel Serverless Functions](https://vercel.com/docs/functions/serverless-functions)
- Tabela `products` — coluna `short_id` (UUID curto) e `slug`
- Tabela `seller_profiles` — coluna `slug`
- Tabela `slug_redirects` — mapeamento de slugs antigos para novos (criada na Task 4)
