# Higgsfield MCP — Pesquisa Completa para Integração na Modify

**Data:** 2026-05-14
**Objetivo:** Avaliar o MCP do Higgsfield para geração de vídeos para redes sociais e o site da Modify, definir a melhor arquitetura de integração, e mapear o que pode e não pode ser feito.

---

## 1. TL;DR — Recomendação Executiva

1. **O MCP do Higgsfield NÃO deve ser instalado dentro do repositório Modify-Web.** Ele é um **conector lado-Claude** (não uma biblioteca para produção). Você o adiciona em **Claude Desktop / Claude.ai → Settings → Connectors**, não em `package.json`.
2. **Para uso produtivo dentro do site Modify** (ex.: gerar vídeo automaticamente quando um novo produto é cadastrado, criar hero-shots em batch, gerar vídeos de lookbook por seller), o caminho correto é a **Higgsfield Cloud API (REST)** consumida por uma **Supabase Edge Function** dedicada — esse sim pode ser um "projeto/módulo separado" dentro do nosso monorepo (`supabase/functions/higgsfield-generate/`).
3. **Para o time de marketing/social media** (TikTok, Instagram, Pinterest), o MCP é ideal: instala-se no Claude Desktop dos editores, eles conversam com o agente, e os vídeos saem prontos. Zero código.
4. **Custo realista para Modify** (com ~2.000 produtos): plano **Ultra ($99/mês anual, 3.000 créditos)** cobre ~120 vídeos Kling 3.0 720p/mês ou ~50 vídeos Veo 3.1. Pricing está descrito na seção 6.
5. **Licença comercial:** Higgsfield **não reivindica propriedade** sobre outputs — uso comercial liberado em todos os planos pagos. ✅ Compatível com ads pagos, ecommerce listings, redes sociais e campanhas de cliente.
6. **Soul ID** (consistência de personagem com 10–20 fotos, treino ~5min) é o recurso-chave para criar **modelos virtuais consistentes** para os sellers de moda da Modify — substitui photoshoot real.

---

## 2. O que é o Higgsfield MCP

### 2.1 Definição

O **Higgsfield MCP** é um **servidor remoto Model Context Protocol** hospedado em `https://mcp.higgsfield.ai` que expõe a stack completa de geração de imagem e vídeo do Higgsfield (30+ modelos) como **ferramentas (tools)** que qualquer agente compatível com MCP pode invocar.

Foi lançado oficialmente em **30 de abril de 2026**.

### 2.2 Arquitetura

- **Transporte:** HTTP streamable
- **Autenticação:** **OAuth via conta Higgsfield** (não usa API key — login na primeira conexão e pronto)
- **Endpoint MCP:** `https://mcp.higgsfield.ai`
- **Fluxo:** Agente lista ferramentas → escolhe modelo → chama → recebe job ID → polling assíncrono → recebe URL do asset

### 2.3 Clientes compatíveis (confirmados)

- **Claude** (claude.ai, Desktop, Code, Cowork)
- **Cursor, VS Code** (via configuração MCP)
- **OpenClaw, Hermes Agent, NemoClaw**
- Qualquer runtime MCP-compatível (incluindo agentes próprios via SDK)

### 2.4 Ferramentas (tools) expostas

| Categoria | Função |
|-----------|--------|
| **Image Generation** | Soul 2.0, GPT Image 2, Nano Banana Pro, Flux 2, Seedream 5.0 Lite |
| **Video Generation** | Sora 2, Veo 3.1, Kling 3.0, Seedance 2.0, Wan 2.6, MiniMax Hailuo 02, Soul Cinema |
| **Marketing Studio** | 9 presets curados (UGC, unboxing, product review, TV spot, hyper motion) |
| **Soul Character** | Treinar e reusar identidade visual consistente entre gerações |
| **History/Assets** | Buscar e referenciar gerações anteriores |
| **Edit Video** | Inpainting, reframing, upscale, estabilização, sync de áudio |

---

## 3. Modelos disponíveis — comparativo

### 3.1 Vídeo

| Modelo | Forte em | Duração | Resolução | Custo (créditos) |
|--------|----------|---------|-----------|------------------|
| **Sora 2** | Realismo, narrativa, físicas | até 15s | até 4K | 40–70/vídeo |
| **Veo 3.1** | Cinematografia, áudio nativo | até 8s | 720p–4K | ~58/8s 720p |
| **Kling 3.0** | Velocidade, movimento dinâmico | 5–10s | 720p–1080p | ~7/5s 720p |
| **Seedance 2.0** | Coerência temporal, sweep de câmera | 5–10s | 720p–1080p | ~25/5s 720p |
| **Wan 2.6** | Fashion/lifestyle | 5–10s | 720p–1080p | médio |
| **MiniMax Hailuo 02** | Custo-benefício | 5–10s | 720p | baixo |
| **Soul Cinema** | DoP, 1.296 lentes selecionáveis | 5–10s | 1080p | alto |

### 3.2 Imagem

| Modelo | Forte em | Resolução | Custo |
|--------|----------|-----------|-------|
| **Soul 2.0** | Fashion, editorial, fotorealismo | até 4K | médio |
| **GPT Image 2** | Texto dentro da imagem | 4K | alto |
| **Nano Banana Pro** | Velocidade + qualidade geral | até 4K | 2 créditos |
| **Flux 2** | Generalista premium | 4K | médio |
| **Seedream 5.0 Lite** | Custo baixo | 1080p–2K | baixo |

---

## 4. Recurso-chave: Soul ID (consistência de personagem)

### 4.1 Por que importa para Modify

Modify é marketplace de moda. Cada seller precisaria de **photoshoot** para mostrar peças no corpo. Soul ID permite treinar **um modelo virtual** (uma "musa" virtual da marca do seller) e gerar **lookbooks inteiros** com a mesma pessoa, mesmo rosto, mesma silhueta — em **5 minutos de treino**.

### 4.2 Requisitos de treinamento

- **Fotos:** 10–20 fotos (idealmente 20+) da mesma pessoa
- **Qualidade:** Luz consistente, ângulos variados do rosto
- **Tempo:** ~5 minutos
- **Plano:** Disponível a partir do Soul Plan ($9/mês) ou incluso no Plus/Ultra

### 4.3 Aplicações na Modify

1. **Lookbook por seller:** Cada seller treina 1 Soul ID, gera 40 peças/coleção sem photoshoot
2. **Try-on virtual:** Cliente vê a peça em um "modelo padrão Modify" antes de comprar
3. **Conteúdo para ads:** Mesma modelo virtual em todas campanhas do seller — branding consistente
4. **Variações sazonais:** Mesmo Soul ID rodando em "Verão Bahia", "Inverno SP", "NY Fashion Week"

> Marcas mid-market DTC relatam **91% de redução de custo** em lookbooks sazonais usando essa abordagem.

---

## 5. Marketing Studio + Presets para E-commerce

A plataforma traz **30+ presets** prontos. Os mais relevantes para Modify:

### 5.1 Fashion & Lifestyle
- **Outfit Switch** — troca de roupa em sequência
- **Outfit Check** — pessoa girando mostrando o look
- **Catwalk** — passarela
- **Timelapse Glam** — get-ready/glow-up
- **Clothes Rain** — efeito de roupas caindo (transição)

### 5.2 Produto
- **3D Rotation** — produto girando 360° (essencial para PDP)
- **Exploded View** — decomposição do produto
- **Plate Check** — close cinematográfico

### 5.3 Cinematográficos
- **Bullet Time, Arc Left/Right, Roll Transition** — movimento de câmera dramático
- **Sand Cut, Paint Splash, Clone Explosion** — transições virais (TikTok)

### 5.4 Formatos por plataforma (saída automática)

| Plataforma | Formato típico | Duração |
|------------|----------------|---------|
| TikTok / Reels / Shorts | 9:16 vertical | 15–30s |
| Instagram Feed | 1:1 ou 4:5 | 15–60s |
| YouTube pre-roll | 16:9 | 6–15s |
| PDP Modify (site) | 16:9 ou 1:1 | 5–10s |

---

## 6. Pricing — análise para Modify

### 6.1 Planos (cobrança anual)

| Plano | Preço (anual) | Créditos/mês | Vídeos paralelos | Imagens paralelas |
|-------|---------------|--------------|-------------------|-------------------|
| **Basic** | $5/mês | 70 | 2 | 2 |
| **Plus** | $39/mês | 1.000 | 6 | 8 |
| **Ultra** | $99/mês | 3.000–9.000 | 8 | 8 |
| **Business** | $62/assento | 1.500/assento | 16 | 16 |

### 6.2 Quantos vídeos cabem em cada plano?

**Plano Ultra (3.000 créditos/mês):**
- ~**420 vídeos Kling 3.0** 720p/5s (7 créditos cada) — bom para volume
- ~**120 vídeos Seedance 2.0** 720p/5s (25 créditos cada)
- ~**50 vídeos Veo 3.1** 720p/8s (58 créditos cada) — alta qualidade
- ~**75 vídeos Sora 2** (~40 créditos médio)

**Plano Plus (1.000 créditos/mês):**
- ~140 vídeos Kling 3.0
- ~40 vídeos Seedance
- ~17 vídeos Veo 3.1

### 6.3 Considerações importantes sobre créditos

- ⚠️ **Não acumulam:** Créditos do plano expiram no fim do ciclo (não rolam para o próximo mês)
- ⚠️ **Top-ups expiram em 90 dias**
- ✅ **Ultra anual** dá direito a **1 modelo unlimited** (Nano Banana 2, Wan 2.6, Seedance 1.5 Pro ou Kling 2.6) — bom para iteração ilimitada de uma família de modelos
- ✅ **Soul Character:** treino é one-time; depois de treinado, uso é "grátis" (só paga a geração que usa o ID)

### 6.4 Recomendação para Modify

- **Fase 0 (validação):** Plus anual ($39/mês) — uso direto pelo time de marketing via MCP
- **Fase 1 (rollout para sellers):** Business ($62/assento) — múltiplos editores, créditos compartilhados
- **Fase 2 (escala):** Ultra anual + API consumo programático (cobrado em créditos do plano)

---

## 7. Licença comercial — verificado ✅

- Higgsfield **não reivindica propriedade** sobre inputs ou outputs
- Uso comercial **liberado em todos os planos pagos**: ads pagos, listings de e-commerce, campanhas, redes sociais
- ⚠️ **Atenção:** Você concede licença ao Higgsfield para **treinar modelos com seus inputs/outputs** — significa que se um seller subir fotos sensíveis, elas podem alimentar o treino. Decidir política interna sobre isso.
- ⚠️ **Marcas/Pessoas reais:** Cuidado ao usar referências de marcas concorrentes, celebridades ou personalidades — responsabilidade do usuário.

---

## 8. Setup do MCP no Claude Code / Claude Desktop

### 8.1 Passo a passo (60 segundos)

1. Abrir Claude (web ou Desktop) → **Settings → Connectors**
2. Clicar em **Add custom connector**
3. **Nome:** `Higgsfield` — **URL:** `https://mcp.higgsfield.ai`
4. **Add → Connect** → autenticar com conta Higgsfield (OAuth)
5. (Recomendado) Permissões → **Always Allow** para evitar prompt a cada chamada
6. Testar com prompt: `list your tools` — deve aparecer os tools do Higgsfield

### 8.2 Verificação

No Claude, rode:
```
Generate a 5-second cinematic shot of a Brazilian woman wearing a linen 
beach dress walking on Ipanema, golden hour. Use Seedance 2.0, 720p, 9:16.
```

Em ~1–2 minutos, retorna URL do vídeo.

### 8.3 Limitações práticas do MCP

- ❌ **Sem cap de orçamento por sessão** — agente desatendido pode estourar créditos
- ❌ **Timeouts agressivos** podem fazer chamada parecer falhar (na verdade é async)
- ⚠️ **Pinning de modelo** funciona, mas geralmente é melhor deixar o agente escolher
- ⚠️ **Não há reconhecimento automático de "vídeo ruim"** — agente precisa ser instruído a iterar
- ❌ **Latência variável**: vídeos levam de segundos a vários minutos

---

## 9. Alternativa: Cloud API (REST) — para integração com o site

### 9.1 Quando usar API em vez de MCP

| Cenário | Use MCP | Use Cloud API |
|---------|---------|---------------|
| Marketing manual gera vídeos pontuais | ✅ | |
| Editor cria pacote de 7 dias de TikTok no chat | ✅ | |
| Webhook: novo produto cadastrado → gerar hero-video | | ✅ |
| Cron diário: gerar 20 lookbooks para destaques da semana | | ✅ |
| Seller dashboard: botão "Gerar vídeo deste produto" | | ✅ |
| Bulk regeneration de fotos antigas para WebP cinematográfico | | ✅ |

### 9.2 Endpoints principais

- **`POST /v1/generations`** — submeter geração (text-to-image, text-to-video, image-to-video)
- **`GET /v1/generations/{id}`** — polling de status
- **`DELETE /v1/generations/{id}`** — cancelar

### 9.3 Autenticação

```http
Authorization: Bearer YOUR_API_KEY
Content-Type: application/json
```

API keys são geradas em `https://cloud.higgsfield.ai/api-keys`.

### 9.4 Request example (text-to-video)

```json
POST /v1/generations
{
  "task": "image-to-video",
  "model": "seedance-2.0",
  "image_url": "https://cdn.modifybr.com.br/products/123.jpg",
  "prompt": "Modelo girando 360° com vestido fluindo ao vento, golden hour Ipanema",
  "duration": 5,
  "aspect_ratio": "9:16",
  "fps": 24,
  "webhook_url": "https://www.modifybr.com.br/api/higgsfield-webhook"
}
```

### 9.5 Status HTTP

- `202` — Geração iniciada
- `400` / `422` — Parâmetros inválidos
- `401` — Não autorizado
- `429` — Rate limit (planos grátis: 10 simultâneas)

### 9.6 SDK Python oficial

`pip install higgsfield-client` — repo: `higgsfield-ai/higgsfield-client`. Há também integração via **Make.com** se quiser zero-code.

---

## 10. Arquitetura recomendada para Modify

### 10.1 Decisão: MCP ou API? **Ambos, em camadas distintas.**

```
┌─────────────────────────────────────────────────────────────┐
│  CAMADA 1 — TIME DE MARKETING/CRIATIVO (humano + Claude)    │
│  Claude Desktop + MCP Higgsfield                            │
│  Uso: TikTok, Reels, campanhas, ads pagos                   │
│  Volume: ~50–200 vídeos/mês                                 │
└─────────────────────────────────────────────────────────────┘
                              │
                              │ vídeos prontos viram assets
                              ▼
┌─────────────────────────────────────────────────────────────┐
│  CAMADA 2 — SITE/APP MODIFY (programático)                  │
│  Supabase Edge Function `higgsfield-generate`               │
│  → chama Cloud API REST (Bearer token)                      │
│  Uso: PDP videos, hero shots, bulk lookbooks                │
│  Volume: ~500–2000 vídeos/mês na escala                     │
└─────────────────────────────────────────────────────────────┘
```

### 10.2 Por que **NÃO** colocar o MCP dentro do repo Modify-Web

- MCP é um **conector OAuth-based** consumido por agentes — não é uma biblioteca para servidor web
- Não há "npm install higgsfield-mcp" — você não chama o MCP de dentro do React/Vite
- Tentar wrappear o MCP em código de produção é fricção desnecessária; a API REST existe exatamente para isso
- O MCP **muda** (novos modelos, mudanças de tool shape) — risco de quebrar se acoplar a builds

### 10.3 Arquitetura concreta da Camada 2 (Modify Web)

**Estrutura sugerida (não criar agora — só quando o produto for validado):**

```
supabase/functions/
├── higgsfield-generate/        ← Edge Function: enfileira geração
│   └── index.ts                 → POST /v1/generations
├── higgsfield-webhook/         ← Recebe callback do Higgsfield
│   └── index.ts                 → atualiza linha em product_videos
└── higgsfield-poll-status/     ← Cron fallback (caso webhook falhe)
    └── index.ts
```

**Schema sugerido (Supabase):**

```sql
CREATE TABLE product_videos (
  id uuid PRIMARY KEY,
  product_id uuid REFERENCES products(id),
  higgsfield_job_id text,
  status text CHECK (status IN ('queued','processing','done','failed')),
  video_url text,
  thumbnail_url text,
  model text,
  duration_seconds int,
  aspect_ratio text,
  credits_spent int,
  created_at timestamptz DEFAULT now(),
  completed_at timestamptz
);
```

**Frontend (PDP):** `<VideoPlayer src={product.video_url} poster={product.thumbnail_url} />` com fallback para imagem estática. Lazy load — não bloquear LCP.

### 10.4 Fluxo de seller dashboard (Camada 2 também)

1. Seller clica em "Gerar vídeo deste produto" no dashboard
2. Frontend chama `supabase.functions.invoke('higgsfield-generate', { product_id })`
3. Edge Function:
   - Pega foto principal do produto
   - Monta prompt (com nome, categoria, tags do produto)
   - Chama Cloud API com `webhook_url` apontando para nossa função de webhook
   - Insere linha em `product_videos` com status `queued`
4. Higgsfield processa async, dispara webhook quando pronto
5. Webhook atualiza linha → status `done`, salva URL
6. Realtime do Supabase notifica o seller → toast "Vídeo pronto!"

---

## 11. Casos de uso para Modify

### 11.1 Para o site modifybr.com.br

| Caso de uso | Modelo sugerido | Custo/unidade | Frequência |
|-------------|-----------------|---------------|------------|
| Hero video da home (rotativo, sazonal) | Soul Cinema / Veo 3.1 | ~70 créditos | 4–8/mês |
| Vídeo curto no PDP (substitui foto) | Seedance 2.0 / Kling 3.0 | 7–25 créditos | 200–500/mês |
| Lookbook do seller (5 looks) | Soul ID + Kling 3.0 | ~35 créditos | 20–50/mês |
| Vídeo de unboxing/UGC para listing | Marketing Studio preset | ~40 créditos | 50/mês |
| Banner animado de categoria | Wan 2.6 / Seedance | ~25 créditos | 10/mês |

### 11.2 Para redes sociais

| Caso de uso | Plataforma | Preset/modelo | Volume |
|-------------|------------|---------------|--------|
| TikTok semanal (transições virais) | TikTok | Outfit Switch / Sand Cut | 7/semana |
| Reels com produtos novos | Instagram | Catwalk / Outfit Check | 10/semana |
| Pinterest pins animados | Pinterest | 3D Rotation + Soul ID | 20/semana |
| Stories Instagram (look do dia) | Instagram Stories | UGC preset | 5/dia |
| YouTube Shorts (campanhas) | YT Shorts | Sora 2 ou Veo 3.1 | 2/semana |

### 11.3 Para campanhas pagas (Meta Ads, TikTok Ads)

- **Bake-off A/B/C/D:** Mesmo prompt, 4 modelos diferentes → escolher o que melhor converte
- **Variações por audiência:** Mesmo Soul ID + cenários diferentes (praia/cidade/festa) por persona
- **Iteração rápida:** Reaproveitar histórico do Higgsfield para versionar criativos sem re-shoot

### 11.4 Integração com cupons/promo já existentes

A skill `marketplace-layout-pro` da Modify já trabalha com sections de homepage e cards de produto. Vídeos do Higgsfield podem alimentar:
- `HeroCarousel` (vídeos verticais 9:16 em mobile, 16:9 desktop)
- `ProductCard` com `<video autoplay muted loop playsinline>` em hover
- `CouponCard` com animação de cupom caindo (preset "Clothes Rain" adaptado)
- Banner de campanha em `CategoryHero`

---

## 12. O que **PODE** ser feito

- ✅ Vídeos comerciais até 15s, 4K, qualquer aspect ratio
- ✅ Imagens 4K fotorealistas (Soul 2.0, GPT Image 2)
- ✅ Personagem consistente (Soul ID) — modelos virtuais por seller
- ✅ Movimento de câmera profissional (1.296 lentes Cinema Studio)
- ✅ Sincronização de áudio + clonagem de voz multilíngue
- ✅ Edição: inpainting, upscale, reframing, estabilização
- ✅ Webhook async para integração programática
- ✅ Bake-off entre 6 modelos top (Veo, Sora, Kling, Seedance, Wan, Hailuo)
- ✅ Uso comercial irrestrito em planos pagos
- ✅ MCP funciona com Claude Code, Cursor, VS Code, agents próprios

## 13. O que **NÃO PODE** (ou tem fricção)

- ❌ Vídeos longos (>15s) — precisa stitch manual em editor
- ❌ Embutir o MCP em código React/Vite — MCP é lado-agente
- ❌ Streaming em tempo real (todo output é arquivo MP4 finalizado)
- ❌ Garantia 100% de fidelidade de roupa em peças complexas (rosto sim; estampa intrincada pode variar)
- ❌ Logos/marcas registradas — risco legal, evitar referenciar Nike, Gucci etc.
- ❌ Personagens reais sem consentimento — Soul ID exige fotos de pessoa autorizada
- ⚠️ Créditos não acumulam — desperdício se não usar tudo no mês
- ⚠️ Latência: gerações de alto end (Sora 2, Veo 3.1 4K) podem demorar 5–15min
- ⚠️ Sem GUI para revisar/aprovar antes do download — assets ficam no workspace Higgsfield, precisa baixar e revisar

---

## 14. Riscos e mitigações

| Risco | Mitigação |
|-------|-----------|
| **Estouro de créditos por agente desatendido** | Hard cap por seller (max N vídeos/mês via Edge Function), monitor de uso |
| **Treino com fotos sensíveis** (modelo real do seller) | Termo de uso explícito no upload; gerar Soul ID apenas com consentimento |
| **Qualidade insuficiente em peças com estampa fina** | Sempre revisar antes de publicar; fallback para foto estática |
| **Vendor lock-in** | API REST permite trocar provedor (Runway, Pika, Luma) com mudança contida |
| **Latência matando UX** | Geração SEMPRE async + webhook + Supabase Realtime; nunca síncrono no request HTTP |
| **Disclaimer "AI-generated"** | Adicionar badge "Imagem/Vídeo gerado por IA" no PDP — boas práticas de transparência |

---

## 15. Próximos passos sugeridos

### Fase 0 — Validação manual (2 semanas, custo ~$10)

1. Criar conta Higgsfield Basic ($5/mês × 2)
2. Instalar MCP no Claude Desktop do time de marketing
3. Gerar 10 vídeos de produtos reais da Modify (variando modelos)
4. Validar qualidade e taxa de aceite por categoria (vestido, calça, acessório)
5. Coletar feedback dos sellers

### Fase 1 — Piloto MCP-only (1 mês, custo ~$50)

1. Upgrade para Plus ($39/mês)
2. Marketing produz 1 semana de TikTok + 1 lookbook + 5 PDP vídeos via MCP
3. Postar e medir engagement vs. baseline (CTR, watch time, conversões)
4. Documentar prompts vencedores para o playbook interno

### Fase 2 — Integração programática (3 meses, custo ~$200/mês + dev)

1. Plano Ultra ou Business
2. Criar Edge Function `higgsfield-generate` + webhook + tabela `product_videos`
3. Botão "Gerar vídeo" no seller dashboard
4. Bulk job: gerar vídeos para top 100 produtos do site
5. Adicionar vídeo no PDP atrás de feature flag

### Fase 3 — Soul ID por seller (depois da Fase 2 validar)

1. Wizard de onboarding para seller treinar 1 Soul ID
2. UI para revisar/aprovar gerações
3. Lookbook automático sazonal

---

## 16. Resposta direta: projeto separado ou integrado?

**Não criar projeto separado. Criar módulo separado dentro do mesmo repo.**

Razão:
- O **MCP** vive fora do código — instalado no Claude Desktop dos usuários
- A **integração programática** (Edge Function + tabela Supabase) é uma feature do produto Modify, vive em `supabase/functions/higgsfield-*` + `src/hooks/higgsfield/` no monorepo atual
- Manter no monorepo:
  - Compartilha tipos com `src/types/products.ts`
  - Reusa cliente Supabase já configurado
  - CI/CD único, deploy unificado via Vercel + Supabase Edge
  - Não dispersa credenciais

Único cenário onde justificaria projeto separado: **se Modify decidir vender Higgsfield-as-a-Service** para sellers ou outras marcas (SaaS B2B). Aí faz sentido um microserviço Node/Python isolado. Não é o caso atual.

---

## 17. Fontes pesquisadas

- [Higgsfield MCP — Página oficial](https://higgsfield.ai/mcp)
- [Higgsfield Pricing](https://higgsfield.ai/pricing)
- [MCP Directory — Higgsfield MCP Guide](https://mcp.directory/blog/higgsfield-mcp-guide)
- [Higgsfield Blog — Generate Videos From Claude with MCP](https://higgsfield.ai/blog/Generate-AI-Videos-From-Claude-with-Higgsfield-MCP)
- [SoloSoft — Higgsfield AI MCP Guide 2026](https://www.solosoft.dev/post/higgsfield-ai-mcp-guide-2026/)
- [ClaudeFast — Sora, Veo, Kling from Claude Code](https://claudefa.st/blog/tools/mcp-extensions/higgsfield-mcp)
- [Higgsfield Cloud API](https://cloud.higgsfield.ai/)
- [Apidog — How to Use Higgsfield API](https://apidog.com/blog/higgsfield-api/)
- [GitHub — higgsfield-ai/higgsfield-client (Python SDK)](https://github.com/higgsfield-ai/higgsfield-client)
- [Higgsfield Soul ID — Character Consistency](https://higgsfield.ai/blog/Higgsfield-SOUL-ID-Turns-Your-Photos-Into-AI-Character)
- [Imagine.art — Higgsfield Pricing 2026](https://www.imagine.art/blogs/higgsfield-ai-pricing)
- [Higgsfield Commercial](https://higgsfield.ai/commercial)
- [Flowith — How Fashion E-Commerce Brands Use Higgsfield](https://flowith.io/blog/how-fashion-ecommerce-use-higgsfield-video-lookbooks/)
- [Higgsfield Marketing Studio](https://higgsfield.ai/marketing-studio-intro)
- [Higgsfield AI — Sora 2 Trends](https://higgsfield.ai/blog/AI-Video-Generator-for-Ads-Became-Brands-Secret-Weapon-Sora2)
- [Phemex — Higgsfield AI MCP Server Launch](https://phemex.com/news/article/higgsfield-ai-unveils-mcp-server-for-visual-content-creation-with-claude-77601)

---

**Documento gerado em:** 2026-05-14
**Autor:** Pesquisa orquestrada via Claude Opus 4.7 + WebSearch/WebFetch
**Próxima revisão sugerida:** Após Fase 0 (validação manual) — atualizar custos reais e taxa de aceite por categoria
