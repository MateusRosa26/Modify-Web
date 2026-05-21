# Avaliações de produto: múltiplas fotos e vídeos

**Status:** brainstorming — design parcial salvo (terminal precisou reiniciar). Retomar pela "Seção 2 — Upload".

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

## Decisões já tomadas no brainstorm

1. **Quantidade**: até **3 mídias** por avaliação, mistura livre (3 fotos / 3 vídeos / qualquer combinação).
2. **Vídeo aceito**: sim, faz parte do escopo desta release.
3. **Limites de vídeo**: **15 segundos**, **15 MB por vídeo** (cobre "mostrar caimento/movimento/tecido" em qualidade 1080p; storage previsível ≈ 45MB se 3 vídeos).
4. **Schema (Abordagem A — JSONB)**:
   - Nova coluna `review_media jsonb` em `product_reviews` com check `jsonb_array_length(review_media) <= 3`.
   - Formato: `[{ "type": "image" | "video", "url": "...", "poster_url"?: "..." }]`
   - Colunas legadas (`review_image`, `review_image_webp`, `review_image_thumbnails`): **deixar no schema, parar de escrever e ler.** Drop opcional numa migração de limpeza posterior.
5. **Foto + vídeo coexistem**: nada de "ou foto ou vídeo" — é tudo no mesmo array, identificado por `type`.

### Abordagens rejeitadas

- **B. Tabela `product_review_media` 1:N** — overkill para 0–3 itens fixos, sem necessidade de moderação/likes por mídia. YAGNI.
- **C. Manter `review_image` + adicionar `review_media`** — backward compat inútil em tabela vazia, gera código duplicado.

---

## Design

### Seção 1 — Schema ✅ aprovada

Migração nova em `supabase/migrations/`:

```sql
ALTER TABLE public.product_reviews
  ADD COLUMN review_media jsonb DEFAULT '[]'::jsonb,
  ADD CONSTRAINT review_media_max_3
    CHECK (jsonb_array_length(review_media) <= 3);
```

Formato do JSON (validado no client, não no DB):

```json
[
  { "type": "image", "url": "https://.../user_review_xxx.webp" },
  { "type": "video", "url": "https://.../user_review_xxx.mp4", "poster_url": "https://.../user_review_xxx_poster.webp" }
]
```

### Seção 2 — Upload (pendente apresentação)

**Direção tentativa (a confirmar quando retomar):**

- **Imagem**: reusa `useImageUpload({area:'review'})` que já existe (compressão WebP 800px, q=0.8). Sem mudanças.
- **Vídeo**: novo helper `useVideoUpload` (ou estender `useImageUpload` com `mediaType: 'video'`).
  - Validação client-side:
    - MIME: `video/mp4`, `video/quicktime` (iPhone), `video/webm`.
    - Tamanho: ≤ 15 MB.
    - Duração: ≤ 15 s (via `HTMLVideoElement.duration` antes do upload).
  - Sem compressão server-side (modern phones já entregam mp4 razoável). Se exceder, mensagem clara: "vídeo precisa ter no máximo 15s e 15MB".
  - Upload direto pro bucket `images` (ou bucket novo `review-videos`?) — definir.
- **Poster frame do vídeo**: extrair primeiro frame no client com `HTMLCanvasElement` → upload como WebP via mesmo pipeline de `useImageUpload`. ~50 linhas.
- **Path no Storage**: seguir convenção `user/{userId}/review/{productId}/...`.

**Decisões pendentes:**
- Bucket: reusar `images` ou criar `review-videos`?
- MIME: incluir `.mov` (iPhone exporta nesse formato)?
- O que fazer se o usuário escolher um arquivo grande: rejeitar puro, ou tentar comprimir client-side com algum lib (overhead grande, provavelmente não vale)?

### Seção 3 — UI do ReviewFormModal (pendente)

**Esboço:**

- Substituir o `<input type="file">` único por componente `MediaPicker` (até 3 slots).
- Botão "Adicionar foto ou vídeo" (accept `image/*,video/mp4,video/quicktime,video/webm`).
- Lista horizontal de thumbs já adicionados:
  - Foto: thumb da imagem.
  - Vídeo: thumb do poster com ícone "▶" sobreposto.
  - Cada thumb tem botão "×" pra remover.
- Contador "2/3 mídias" visível.
- Botão de adicionar some quando atinge 3.
- Estados: idle, comprimindo/uploading individual por slot, erro por slot.
- Acessível: aria-labels nos botões de remover, foco visível, `aria-live` no contador.

### Seção 4 — Exibição (pendente)

- `ReviewCard.tsx`, `StoreReviewsModal.tsx`, `pages/seller/reviews/ProductReviews.tsx`:
  - Ler `review.review_media` (não mais `review.review_image`).
  - Renderizar galeria horizontal de até 3 thumbs.
  - Click → lightbox modal:
    - Foto: `<img>` em tamanho cheio.
    - Vídeo: `<video controls poster=...>` com play nativo.
    - Navegação ←/→ entre itens da review.
- Tipo `ProductReview` ganha `review_media: ReviewMedia[]` e o campo `review_image` sai (ou vira `@deprecated`).

### Seção 5 — Hooks e tipos (pendente)

- `src/types/review.ts` (novo, se ainda não existir) com:
  ```ts
  export type ReviewMedia =
    | { type: 'image'; url: string }
    | { type: 'video'; url: string; poster_url: string };
  ```
- `useSubmitProductReview`: payload ganha `media: ReviewMedia[]`, grava em `review_media`. Remove `review_image`.
- `useProductReviews`, `useStoreReviews`, `useSellerDashboardReviews`, `useSellerReviewsCarousel`: select inclui `review_media`. Mapeamento atualizado.
- Tipos `ProductReview`, `StoreReview`, etc.: trocar `review_image?: string` por `review_media: ReviewMedia[]`.

### Seção 6 — Email reminder & moderação (pendente confirmação)

- Email `buyer-review-reminder` e Edge `check-review-reminder`: nenhuma mudança esperada (não referenciam imagem).
- Moderação (admin/seller): mostrar todas as mídias da galeria no painel.

---

## Riscos / cuidados

- **Storage**: 3 vídeos × 15MB = 45MB por review. Em escala, custar atenção. Mitigação: limite hard de 15s e MIME enforcement.
- **iPhone .mov**: arquivos `.mov` são H.264 mas com container QuickTime. Safari toca, Chrome geralmente toca. Testar — se quebrar, converter no client é caro; melhor pedir mp4.
- **Constraint no DB**: apenas valida tamanho do array, não o conteúdo. Schema do JSON é validado no client. Se DB direto, dado pode ficar malformado — mas como tudo passa pelo hook, ok.
- **Mudança de tipo `ProductReview`**: vários hooks/components leem. Cada arquivo precisa ser atualizado no PR ou TS quebra.

---

## Próximos passos (quando retomar)

1. Continuar do "Seção 2 — Upload" e definir bucket / .mov / fallback.
2. Apresentar seções 2–5 uma por uma pro Mateus.
3. Finalizar spec, commit.
4. Spec self-review.
5. Mateus revisa spec final.
6. Invocar `superpowers:writing-plans` pra criar plano de implementação.
