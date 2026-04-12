# Google Search Console — Indexação: status e passo a passo

## O que está funcionando hoje

| Item | Status |
|------|--------|
| **Sitemap** | Gerado em `public/sitemap.xml` com URLs em `https://www.modifybr.com.br/...` |
| **Canonical e SEO no código** | `src/config/seo.ts` e páginas usam `BASE_URL` = `https://www.modifybr.com.br` |
| **Redirect no código** | `vercel.json` já tem redirect 301 de `modifybr.com.br` → `https://www.modifybr.com.br` (após o deploy) |
| **Páginas em www** | O Google consegue rastrear e indexar `https://www.modifybr.com.br/` e as demais URLs em www |

## O que não está “funcionando” (e por quê)

| Item | O que aparece | Motivo |
|------|----------------|--------|
| **Relatório “Page with redirect”** | 2 URLs falhando: `http://modifybr.com.br/` e `https://modifybr.com.br/` | Você está olhando a propriedade do **domínio apex** (`modifybr.com.br`). Essas duas URLs **só redirecionam** para www; o Google não indexa a URL que redireciona, indexa o destino. Por isso o GSC as marca como “página com redirect” — é o comportamento esperado. |
| **Validação “Failed”** | Validação do sitemap/URLs falhou para essas 2 URLs | A validação tenta “resolver” as URLs do relatório; como elas sempre redirecionam, elas continuam na categoria “redirect” e a validação não “corrige” nada. Não é erro do site. |

Resumo: o que importa para ranking é que **https://www.modifybr.com.br/** esteja indexada. As duas URLs do apex existem só para redirecionar; não precisam ser indexadas como página.

---

## Passo a passo: onde fazer cada coisa

### 1. Código (este repositório) — já feito

- **Onde:** `vercel.json`
- **O que:** Redirect 301 de `modifybr.com.br` para `https://www.modifybr.com.br`
- **Status:** Já configurado. Após o próximo deploy, o Vercel aplica esse redirect.

Nada mais é obrigatório no código para esse problema de indexação.

---

### 2. Vercel (hospedagem)

- **Onde:** [vercel.com](https://vercel.com) → seu projeto → **Settings** → **Domains**
- **O que conferir:**
  - `www.modifybr.com.br` deve estar como domínio principal (ou pelo menos apontando para o mesmo projeto).
  - `modifybr.com.br` (apex) deve estar adicionado no mesmo projeto; o Vercel faz o redirect apex → www (e o `vercel.json` reforça o 301).
- **Se o apex não estiver:** adicione `modifybr.com.br` no Vercel para que todo o tráfego (http/https, com ou sem www) caia no mesmo projeto e o redirect do `vercel.json` valha.

---

### 3. DNS (onde o domínio está registrado)

- **Onde:** Painel do registrador do domínio (ex.: Registro.br, Cloudflare, etc.)
- **O que conferir:**
  - Para **www.modifybr.com.br:** registro CNAME ou A apontando para o Vercel (conforme indicado no painel de Domains do Vercel).
  - Para **modifybr.com.br** (apex): normalmente um A record apontando para o IP que o Vercel indicar para o apex, ou uso de “apex redirect”/“flatten” se o provedor tiver.
- Objetivo: tanto `www.modifybr.com.br` quanto `modifybr.com.br` devem resolver para o mesmo projeto no Vercel, para o redirect 301 funcionar.

---

### 4. Google Search Console (principal)

- **Onde:** [search.google.com/search-console](https://search.google.com/search-console) → selecione a **propriedade** correta.

**Passo 4.1 — Usar a propriedade com www (recomendado)**  
- **Onde:** Search Console → seletor de propriedade (canto superior esquerdo).  
- **O que fazer:** Criar ou escolher a propriedade por **prefixo de URL**: `https://www.modifybr.com.br`  
- **Por quê:** Seu sitemap e canonical usam www. Os relatórios de indexação e desempenho devem ser vistos nessa propriedade.

**Passo 4.2 — Enviar o sitemap na propriedade www**  
- **Onde:** Search Console → propriedade `https://www.modifybr.com.br` → menu **Sitemaps**.  
- **O que fazer:** Adicionar o sitemap: `https://www.modifybr.com.br/sitemap.xml` e enviar.  
- **Por quê:** O Google descobre e prioriza as URLs que você quer indexar (todas em www).

**Passo 4.3 — Não depender da propriedade do apex para “corrigir” redirect**  
- **Onde:** Se você tiver uma propriedade **Domínio** (`modifybr.com.br`) ou por **prefixo** `https://modifybr.com.br`.  
- **O que fazer:** Usar essa propriedade só para visibilidade (ex.: ver se o Google encontra algum problema grave). Não esperar que as 2 URLs “Page with redirect” sumam ou passem na validação — elas **devem** redirecionar. O que importa é a indexação em **www**.

**Passo 4.4 — Verificar indexação da URL canônica**  
- **Onde:** Search Console → propriedade `https://www.modifybr.com.br` → **Inspeção de URL**.  
- **O que fazer:** Inspecionar `https://www.modifybr.com.br/`.  
- **O que conferir:** A URL está “URL está no Google” (ou pelo menos “URL pode ser indexada”). Se não estiver, usar “Solicitar indexação” após corrigir qualquer problema indicado.

---

## Resumo rápido

| Onde | O que fazer |
|------|--------------|
| **Código** | Já feito: redirect 301 no `vercel.json`. |
| **Vercel** | Garantir que `www.modifybr.com.br` e `modifybr.com.br` estejam no projeto (Domains). |
| **DNS** | Apontar www e apex para o Vercel conforme a documentação do Vercel. |
| **Search Console** | Usar propriedade `https://www.modifybr.com.br`, enviar sitemap `https://www.modifybr.com.br/sitemap.xml`, acompanhar indexação e desempenho em www. Ignorar “Page with redirect” para as URLs do apex na propriedade do apex. |

O que está “funcionando” de fato: **sitemap, canonical e páginas em www**. O que “não funciona” é só o relatório de redirect na propriedade do apex — e isso é esperado; a correção é usar a propriedade **www** e garantir redirect 301 (código + Vercel + DNS).
