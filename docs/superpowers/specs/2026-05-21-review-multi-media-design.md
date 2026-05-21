# Avaliações de produto: múltiplas fotos e vídeos

**Status:** spec aprovada (brainstorm completo). Próximo passo: `superpowers:writing-plans`.

**Data:** 2026-05-21
**Autor:** Mateus

---

## Contexto

Hoje, ao avaliar um produto comprado, o usuário consegue anexar **apenas 1 foto** (`<input type="file" accept="image/...">`) e **nenhum vídeo**. Queremos permitir **até 3 itens por avaliação, livremente misturando fotos e vídeos**.

### Estado atual (código)

- **Formulário:** `src/components/reviews/ReviewFormModal.tsx`
  - Aceita 1 imagem via input simples, sem preview, sem remoção, sem vídeo.
- **Submit hook:** `src/hooks/user/use-submit-product-review.ts`
  - Grava em `product_reviews.review_image` (varchar única).
- **Leitura:**
  - `src/hooks/product/use-product-reviews.ts` (ProductDetailsPage)
  - `src/hooks/store/use-store-reviews.ts` (StoreReviewsModal)
  - `src/hooks/seller/use-seller-dashboard-reviews.ts` (dashboard do seller)
  - `src/hooks/seller/use-seller-reviews-carousel.ts` (carrossel)
- **Renderização:**
  - `src/components/product/ProductReviews/ReviewCard.tsx`
  - `src/components/store/StoreReviewsModal.tsx`
  - `src/pages/seller/reviews/ProductReviews.tsx`
- **Upload utilitário:** `src/hooks/utils/use-image-upload.ts` + `src/utils/image-compression.ts` (config `review_image`: WebP 800px, q=0.8).

### Estado atual (DB — `product_reviews`)

- **0 rows** na tabela (nenhuma avaliação cadastrada em produção).
- Colunas relevantes hoje: `review_image` (varchar), `review_image_webp` (varchar), `review_image_thumbnails` (jsonb).
- Como está vazia, podemos fazer mudanças de schema sem migrar dados existentes.

---

## Decisões aprovadas

1. **Quantidade:** até **3 mídias** por avaliação, mistura livre (3 fotos / 3 vídeos / qualquer combinação).
2. **Vídeo aceito:** sim, faz parte do escopo desta release.
3. **Limites de vídeo:** **15 segundos**, **15 MB** por vídeo.
4. **Schema (Abordagem A — JSONB):** nova coluna `review_media jsonb` com `CHECK jsonb_array_length(review_media) <= 3`. Colunas legadas ficam no schema mas deixam de ser lidas/escritas.
5. **Bucket:** novo bucket dedicado `review-media`. Foto e vídeo de review vão juntos pra lá. Foto deixa de usar o bucket `images` quando vinda de review.
6. **Formatos de vídeo aceitos:** `mp4`, `mov`, `webm`.
7. **Fallback de tamanho/duração:** **rejeitar** com mensagem clara orientando o user a cortar no celular. Sem compressão/transcoding client-side.
8. **Upload imediato ao selecionar** (não no submit). Submit final só persiste URLs no DB.
9. **Email reminder:** sem mudanças. Templates atuais não referenciam mídia.

### Abordagens rejeitadas

- **Schema B (tabela 1:N `product_review_media`):** overkill para 0–3 itens, sem necessidade de moderação/likes por mídia.
- **Schema C (manter `review_image` + adicionar `review_media`):** backward compat inútil em tabela vazia, gera código duplicado.
- **`ffmpeg.wasm` no client:** bundle de ~30MB lazy-loaded, processamento lento, ganho marginal.
- **Bucket compartilhado com `images`:** funciona, mas dificulta monitorar custo e aplicar policies específicas pra mídia de review.

---

## Design

### Seção 1 — Schema

Migration nova em `supabase/migrations/YYYYMMDDHHMMSS_product_reviews_review_media.sql`:

```sql
ALTER TABLE public.product_reviews
  ADD COLUMN review_media jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD CONSTRAINT product_reviews_review_media_max_3
    CHECK (jsonb_array_length(review_media) <= 3);

COMMENT ON COLUMN public.product_reviews.review_media IS
  'Array de até 3 ReviewMediaItem. Formato: [{type:image|video, url, poster_url?}]';
```

Formato do JSON (validado no client, não no DB):

```json
[
  { "type": "image", "url": "https://.../img_xxx.webp" },
  { "type": "video", "url": "https://.../video_xxx.mp4", "poster_url": "https://.../video_xxx_poster.webp" }
]
```

Migration **separada** futura (fora deste PR) pode dropar `review_image`, `review_image_webp`, `review_image_thumbnails`.

#### Migration adicional — RPC `get_seller_reviews_optimized`

`use-seller-reviews-carousel.ts:26` chama uma RPC (`get_seller_reviews_optimized`) que hoje retorna um shape sem `review_media`. Para o carrossel expor mídia como capa do mini-card (Seção 4), a função SQL precisa ser alterada.

Migration `YYYYMMDDHHMMSS_get_seller_reviews_optimized_review_media.sql`:

```sql
CREATE OR REPLACE FUNCTION public.get_seller_reviews_optimized(p_seller_id uuid, p_limit int DEFAULT 10)
RETURNS TABLE (
  -- ...campos existentes da função atual...
  review_media jsonb
)
LANGUAGE sql STABLE
AS $$
  -- corpo da função atual + adicionar review_media no SELECT final
$$;
```

O plano de implementação tem como tarefa concreta: ler o corpo atual da RPC (via `mcp__supabase__execute_sql` com `pg_get_functiondef`) e regenerá-lo adicionando `review_media` no retorno. Rollback é a definição atual byte-identical.

### Seção 2 — Upload

#### Bucket `review-media`

Migration `YYYYMMDDHHMMSS_review_media_bucket.sql`:

```sql
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'review-media',
  'review-media',
  true,
  16777216, -- 16MB (margem pros 15MB do vídeo)
  ARRAY['image/jpeg','image/png','image/webp','image/gif',
        'video/mp4','video/quicktime','video/webm']
);

-- RLS na storage.objects
CREATE POLICY "review_media_public_read" ON storage.objects
  FOR SELECT TO public USING (bucket_id = 'review-media');

CREATE POLICY "review_media_owner_write" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (
    bucket_id = 'review-media'
    AND (storage.foldername(name))[1] = 'user'
    AND (storage.foldername(name))[2] = auth.uid()::text
  );

CREATE POLICY "review_media_owner_delete" ON storage.objects
  FOR DELETE TO authenticated USING (
    bucket_id = 'review-media'
    AND (storage.foldername(name))[1] = 'user'
    AND (storage.foldername(name))[2] = auth.uid()::text
  );
```

#### Convenção de path

```
review-media/
  user/{userId}/review/{productId}/
    ├── img_{timestamp}_{hash}.webp            (foto)
    ├── video_{timestamp}_{hash}.{mp4|mov|webm} (vídeo)
    └── video_{timestamp}_{hash}_poster.webp   (poster do vídeo)
```

#### Imagem

Reusa `useImageUpload({area:'review'})` — mesma compressão WebP 800px q=0.8 que já existe. Único ajuste: parâmetro opcional `bucket?: 'images' | 'review-media'` (default `'images'`) — quem chama (o `MediaPicker`) passa `bucket: 'review-media'` explicitamente.

#### Vídeo

Novo hook `src/hooks/utils/use-video-upload.ts`. Validação client-side **nessa ordem** (mais barata primeiro):

1. **MIME:** `video/mp4`, `video/quicktime`, `video/webm`. Outros → rejeita.
2. **Tamanho:** `file.size <= 15 * 1024 * 1024`. Maior → rejeita.
3. **Duração:** cria `<video>` off-DOM, lê `duration` no evento `loadeddata` (não `loadedmetadata` — containers QuickTime `.mov` no Safari iOS podem retornar `NaN`/`Infinity` em `loadedmetadata`). Se `duration` ainda for inválido (NaN/Infinity), rejeita com mensagem genérica `"Não foi possível ler o vídeo. Tente outro arquivo."`. Se `> 15.5s` (tolerância 0.5s) → rejeita com a mensagem específica.

Sem compressão/transcoding. Upload direto pro bucket `review-media`.

#### Poster frame

Após validar duração, no mesmo `<video>` off-DOM:

1. `currentTime = 0.1`
2. Esperar `seeked`
3. Desenhar em `<canvas width=480>` proporcional
4. Exportar via `canvas.toBlob('image/webp', 0.8)`
5. Upload pelo mesmo pipeline de `useImageUpload`, com sufixo `_poster` no nome

Justificativa: queremos `<img>` nas thumbs da galeria (lightweight, sem carregar vídeo) e uniformizar UX entre browsers (Safari mobile às vezes mostra frame preto sem poster explícito).

#### Mensagens de erro (pt-BR)

- MIME inválido: `"Formato não suportado. Envie mp4, mov ou webm."`
- Tamanho: `"Vídeo precisa ter no máximo 15MB. Use o editor do seu celular pra cortar antes de subir."`
- Duração: `"Vídeo precisa ter no máximo 15 segundos. Use o editor do seu celular pra cortar antes de subir."`

#### Upload imediato (não no submit)

Quando o user escolhe um arquivo no `MediaPicker`, o upload começa **na hora**. Submit final só envia URLs já prontas pro `useSubmitProductReview`.

**Trade-off:** se user fechar o modal sem submeter, o arquivo fica órfão no Storage. **Mitigação não-bloqueante (fora deste PR):** cleanup script futuro deletando arquivos em `review-media/` com >24h não-referenciados em `product_reviews.review_media`.

### Seção 3 — UI do ReviewFormModal

#### Componente novo: `<MediaPicker>`

`src/components/reviews/MediaPicker.tsx` + `.module.css` co-localizado. Substitui o `<input type="file">` atual do `ReviewFormModal.tsx` (linhas 149-158).

```ts
interface MediaPickerProps {
  value: ReviewMediaItem[];
  onChange: (media: ReviewMediaItem[]) => void;
  productId: string;
  maxItems?: number; // default 3
}
```

#### Layout (mobile-first)

```
┌─────────────────────────────────────────────┐
│ Fotos e vídeos (opcional)         2/3       │
│                                             │
│  ┌──────┐  ┌──────┐  ┌──────┐               │
│  │ img  │  │ ▶    │  │  +   │               │
│  │  [×] │  │ [×]  │  │      │               │
│  └──────┘  └──────┘  └──────┘               │
│   foto 1    vídeo 2   adicionar             │
│                                             │
│ Até 3 itens. Vídeo: 15s, 15MB.              │
└─────────────────────────────────────────────┘
```

- Thumbs 80×80px desktop, 72×72px mobile.
- Botão "+" some quando `value.length === maxItems`.
- Contador `aria-live="polite"`.

#### State machine por slot

| Estado | Visual | Remoção |
|---|---|---|
| `uploading` | Thumb cinza + spinner + barra de progresso | Sim (cancela upload) |
| `uploaded` | Thumb final + ▶ se vídeo + botão × | Sim — **deleta do bucket imediatamente** |
| `error` | Quadrado vermelho + ⚠ + msg curta | Sim, ou click pra retry |

Não há estado idle separado — assim que o arquivo é escolhido, o upload começa.

#### Delete imediato (botão × no slot)

Quando user clica × num slot `uploaded`:

1. Chama `supabase.storage.from('review-media').remove([path_do_arquivo])`. Pra vídeo, também remove o poster.
2. Remove o item do `value` via `onChange`.
3. Se a chamada de delete falhar, **não bloqueia a remoção do state** — só loga em console. O cleanup script futuro pega esses casos.

Isso minimiza órfãos no Storage em fluxos comuns (user troca de ideia entre selecionar e submeter). O cleanup script futuro cobre o caso "user fecha o modal sem submeter".

**Policy RLS já cobre o caso:** `review_media_owner_delete` permite delete pelo dono do path (`auth.uid()` = 2º segmento). MediaPicker chama enquanto user está logado.

#### Input file

```html
<input
  type="file"
  accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm"
  onChange={handleSelect}
/>
```

Sem atributo `capture` — o picker nativo do mobile já oferece "tirar foto/gravar" ou "galeria".

#### Lightbox de preview

Click em thumb durante a edição abre o `<MediaLightbox>` (componente compartilhado da Seção 4). User pode ver o vídeo antes de submeter. Z-index acima do `ReviewFormModal`.

#### Submit simplificado

```ts
// Antes
const result = await uploadImage(imageFile);
submit({ review_image: result.image.webpUrl });

// Depois
submit({ review_media: value }); // value já tem URLs prontas
```

`isSubmitting` reflete só o `mutateAsync` — em milissegundos.

#### Validação no submit

- `value` pode ser `[]` (mídia é opcional).
- Se algum slot está `uploading` → botão "Enviar" desabilitado.
- Se algum slot está `error` → exibe `"Remova ou tente reenviar a mídia com problema."` e bloqueia submit.

#### Acessibilidade

- Botões de remover: `aria-label="Remover foto 1"` / `aria-label="Remover vídeo 2"`.
- Foco volta pro botão "+" após remoção.
- Contador 2/3: `aria-live="polite"`.
- Thumbs são `<button>`, focáveis e ativáveis por teclado.

### Seção 4 — Exibição

#### Componente compartilhado: `<MediaLightbox>`

`src/components/reviews/MediaLightbox.tsx` — único lightbox usado em **3 contextos**:
- Preview no `MediaPicker` (Seção 3)
- Click em thumb dentro do `ReviewCard`
- Click em thumb dentro do `StoreReviewsModal` e painéis seller

```ts
interface MediaLightboxProps {
  media: ReviewMediaItem[];
  initialIndex: number;
  isOpen: boolean;
  onClose: () => void;
}
```

Comportamento:
- Foto: `<img src={url} />` em fundo `rgba(0,0,0,0.92)`.
- Vídeo: `<video controls poster={poster_url} preload="metadata" autoPlay playsInline />`.
- Navegação: setas `← →` (teclado + botões), swipe horizontal no mobile.
- Fecha: `Esc`, click no backdrop, botão `×`.
- Focus trap + body scroll lock + `aria-modal="true"`.

#### Componente compartilhado: `<MediaGallery>`

`src/components/reviews/MediaGallery.tsx` (~40 linhas) — recebe `media: ReviewMediaItem[]`, renderiza thumbs e abre lightbox:

```
[ foto ] [ ▶ video ] [ foto ]
  80px    80px        80px      (60px no mobile)
```

Renderização interna:
- **Foto:** `<img src={url} loading="lazy" />`.
- **Vídeo:** `<img src={poster_url} loading="lazy" />` + overlay `▶` absoluto centro.

Cada thumb é um `<button>` focável que abre `<MediaLightbox>` no índice correspondente.

#### Arquivos afetados

| Arquivo | Mudança |
|---|---|
| `src/components/product/ProductReviews/ReviewCard.tsx` | Linhas 54-58: substituir bloco `review_image` por `<MediaGallery media={review.review_media} />` |
| `src/components/store/StoreReviewsModal.tsx` | Mesma substituição |
| `src/pages/seller/reviews/ProductReviews.tsx` | Mesma substituição |
| `src/components/reviews/MediaGallery.tsx` | **Novo** |
| `src/components/reviews/MediaLightbox.tsx` | **Novo** |

#### Carrossel do seller

`use-seller-reviews-carousel` passa a expor `review_media`. Mini-card mostra **primeira mídia** como capa, com badge ▶ se vídeo. Click vai pro produto (sem lightbox no carrossel).

#### Performance

- Thumbs com `loading="lazy"`.
- Vídeo no lightbox: `preload="metadata"` — não baixa o vídeo até user dar play.
- Posters são WebP comprimidos (~10-30KB cada).
- `MediaLightbox` é code-split via `React.lazy` (impacto zero no bundle inicial das páginas de produto/loja).
- **Suspense fallback:** `<div className="lightbox-loading">Carregando…</div>` centralizado em fundo escuro semitransparente. Carregamento típico < 200ms (chunk pequeno), na prática invisível. O fallback fica em `MediaGallery`/`MediaPicker`, não no consumidor.

#### Acessibilidade

- Galeria: `role="group" aria-label="Mídias da avaliação"`.
- Thumbs: `aria-label="Abrir foto 1"` / `aria-label="Abrir vídeo 2"`.
- Lightbox: `role="dialog" aria-modal="true" aria-label="Visualizador de mídia"`. Foco vai pro `×` ao abrir, volta pra thumb ao fechar.

### Seção 5 — Hooks e tipos

#### Tipo novo

`src/types/review.ts`:

```ts
export type ReviewMediaItem =
  | { type: 'image'; url: string }
  | { type: 'video'; url: string; poster_url: string };

export type ReviewMedia = ReviewMediaItem[];
```

#### Hooks de leitura

Todos os 4 ganham `review_media` no retorno e o tipo troca `review_image?: string` por `review_media: ReviewMediaItem[]`:

- `src/hooks/product/use-product-reviews.ts` (tipo `ProductReview`) — query direta, adicionar coluna no `.select(...)`.
- `src/hooks/store/use-store-reviews.ts` (tipo `StoreReview`) — query direta, idem.
- `src/hooks/seller/use-seller-dashboard-reviews.ts` — **bug pré-existente:** o select (linha 55-67) não inclui `review_image` hoje e o map (linha 104) força `review_image: undefined`. Plano precisa: (a) adicionar `review_media` no select, (b) trocar `review_image: undefined` por `review_media: review.review_media ?? []`, (c) atualizar tipo `SellerDashboardReview`.
- `src/hooks/seller/use-seller-reviews-carousel.ts` — chama a RPC `get_seller_reviews_optimized` (não query direta). Depende da **migration da RPC** descrita na Seção 1 ser aplicada primeiro. Após isso, atualizar o tipo de retorno do hook pra incluir `review_media`.

#### Hook de submit

`src/hooks/user/use-submit-product-review.ts`:

```ts
interface SubmitReviewArgs {
  // ...campos existentes (rating, content, sub-ratings)...
  review_media: ReviewMediaItem[]; // [] se sem mídia
}
```

Insert grava `review_media` direto (já é JSONB). Sem upload aqui — `MediaPicker` já fez tudo.

#### Hook novo: `useVideoUpload`

`src/hooks/utils/use-video-upload.ts`:

```ts
useVideoUpload({
  userType: 'user',
  area: 'review',
  entityId: productId,
}): {
  uploadVideo: (file: File) => Promise<{ url: string; poster_url: string }>;
  isUploading: boolean;
  uploadProgress: number;  // 0-100, combinado vídeo + poster
  error: Error | null;
}
```

Sem compressão. Valida MIME/tamanho/duração, gera poster via canvas, dispara 2 uploads paralelos (vídeo + poster) pro bucket `review-media`. Retorna `{ url, poster_url }` compatível com `ReviewMediaItem` tipo `video`.

#### Ajuste em `use-image-upload.ts`

Duas mudanças:

1. **Bucket configurável:** aceitar `bucket?: 'images' | 'review-media'` no config (default `'images'`). Substituir as 6 ocorrências hardcoded de `.from('images')` por `.from(config.bucket ?? 'images')`. Caller (MediaPicker) passa `bucket: 'review-media'`.

2. **`skipAuditRow?: boolean` (default `false`):** hoje o hook insere uma row em `image_uploads` por upload (tabela de auditoria/galeria global). Para foto e poster de review, a **fonte da verdade é `product_reviews.review_media`** — manter row em `image_uploads` polui essa tabela com mídia ephêmera de review. Caller (MediaPicker) passa `skipAuditRow: true`. Vídeo não tem esse problema (`useVideoUpload` é hook novo e não toca `image_uploads`).

#### Importações de tipo

- `ReviewFormModal.tsx`: importa `ReviewMediaItem[]` (em vez de `imageFile` local).
- `ReviewCard.tsx`, `StoreReviewsModal.tsx`, `pages/seller/reviews/ProductReviews.tsx`: tipo já vem dos hooks atualizados.
- `MediaGallery.tsx` e `MediaLightbox.tsx`: importam `ReviewMediaItem` de `@types/review`.

### Seção 6 — Email reminder & moderação

#### Email reminder

Arquitetura espelhada (confirmada via grep):

- Fonte da verdade: `src/utils/email/templates/buyer-review-reminder.ts`.
- Mirror em edge functions: `supabase/functions/_shared/email/templates/buyer-review-reminder.ts`.
- Sync via `npm run sync-email-templates`.
- Drift guard no build + teste `templates-sync.test.ts`.

**Nenhum dos dois arquivos referencia `review_image`.** Zero mudança em ambos.

#### Moderação admin

**Não existe painel admin de moderação de reviews hoje.** Fora de escopo desta feature. Quando criarmos no futuro, ele já consome `review_media` automaticamente reusando `<MediaGallery>` + `<MediaLightbox>`.

#### Painel do seller

Coberto na Seção 4 — `<MediaGallery>` é injetada em `pages/seller/reviews/ProductReviews.tsx`. Seller vê todas as mídias da review. Sem botão de remover mídia (seller não modera mídia individual; usa fluxo existente de contestação).

#### O que NÃO muda

- `buyer-review-reminder` template (em ambos os locais).
- `check-review-reminder` edge function.
- Fluxo de contestação de review.

---

## Arquivos auditados sem mudança

Estes consomem `product_reviews` mas **não tocam mídia**. Listados aqui pra evitar surpresa no plano:

- `src/hooks/user/use-order-reviews-status.ts` — verifica se o user já avaliou produtos de um pedido. Só seleciona `id`/`product_id`/`order_id`. Sem mudança.
- `api/cron/generate-insights.ts:782` (ou caminho equivalente em `supabase/functions/cron-generate-insights/index.ts`) — agrega `rating` para insights de seller. Sem mudança.

## Riscos / cuidados

- **Storage:** 3 vídeos × 15MB = 45MB por review. Em escala, custar atenção. Mitigação: limite hard de 15s/15MB e enforcement no bucket (`file_size_limit`).
- **iPhone .mov:** containers QuickTime com H.264 — Safari toca, Chrome toca na maioria dos casos. Mitigação no upload: usar `loadeddata` para ler `duration` (não `loadedmetadata`) e rejeitar se `NaN`/`Infinity`. Se algum browser específico não tocar no playback, fica como issue conhecida (não bloqueia release).
- **Constraint no DB valida só tamanho, não shape:** um cliente desonesto pode `PATCH` direto pelo PostgREST e injetar `{"type":"image","url":"javascript:..."}` no `review_media`. Mitigação: render sempre usa `<img>` ou `<video>` (não interpola URL em `href` perigoso) e tipo no client estreita via discriminated union — mas vale anotar como follow-up uma `CHECK` que valide as keys mínimas (`?| array['type','url']` por item) ou um trigger BEFORE INSERT.
- **Mudança de tipo `ProductReview`:** vários hooks/components leem. Cada arquivo precisa ser atualizado no mesmo PR ou TS quebra. Lista exata acima.
- **Órfãos no Storage:** delete imediato cobre o caso intra-sessão; user que fecha modal sem submeter ainda deixa órfão. Cleanup script futuro (não bloqueia).
- **Code-split do lightbox:** Modify é CSR puro com Vite (sem SSR), então `React.lazy` + `<Suspense>` é trivial. Verificar só que o Suspense fallback fica dentro do `MediaGallery`/`MediaPicker`, não bubble pra fora.

---

## Critérios de aceitação

1. User pode anexar até 3 mídias (mix livre de foto e vídeo) ao avaliar um produto.
2. Vídeos > 15s ou > 15MB são rejeitados com mensagem clara.
3. Formatos `mp4`, `mov`, `webm` aceitos. Outros formatos de vídeo rejeitados.
4. Cada review exibida em ProductDetailsPage, StoreReviewsModal e painel seller mostra galeria de thumbs.
5. Click em thumb abre lightbox em tela cheia com navegação.
6. Bucket `review-media` criado com RLS correta (público read, owner write/delete).
7. `product_reviews.review_media` populada e constraint `<=3` funcionando.
8. Carrossel do seller mostra primeira mídia como capa do mini-card.
9. Submit do form é rápido (< 1s) — uploads pesados acontecem em background ao selecionar.
10. Email reminder e fluxo de moderação continuam funcionando sem alteração.

---

## Próximo passo

Invocar `superpowers:writing-plans` para gerar plano de implementação detalhado a partir desta spec.
