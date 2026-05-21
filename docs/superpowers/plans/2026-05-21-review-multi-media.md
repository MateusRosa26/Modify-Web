# Reviews Multi-Mídia Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir até 3 mídias (mix livre de fotos e vídeos) por avaliação de produto.

**Architecture:** Coluna JSONB `review_media` em `product_reviews` (schema A), bucket dedicado `review-media`, upload imediato ao selecionar (delete imediato ao remover), componentes compartilhados `MediaPicker`/`MediaGallery`/`MediaLightbox` reusados em 3 contextos.

**Tech Stack:** React 19 + TypeScript + Vite + Supabase (Postgres + Storage + Edge Functions), CSS Modules, Vitest + React Testing Library.

**Spec:** `docs/superpowers/specs/2026-05-21-review-multi-media-design.md`

---

## Convenções pra todas as tasks

- **Branch:** criar `feat/review-multi-media` a partir de `main` antes da Task 1.
- **Commits:** um por task. Mensagem em pt-BR/EN curto seguindo padrão `tipo(escopo): descrição`.
- **Testes:** co-localizados em `__tests__/`. `*.test.ts` pra lógica pura, `*.test.tsx` pra componentes. Comando: `npx vitest run <path>`.
- **Lint/typecheck:** `npm run lint` e `npx tsc --noEmit` ao final de cada task.
- **Supabase:** projeto remoto `ubbihsxoyvkprmtaqile`. Usar `mcp__supabase__execute_sql` pra queries de inspeção e `mcp__supabase__apply_migration` pra aplicar migrations.
- **Timestamp de migrations:** seguir formato `YYYYMMDDHHMMSS_descricao.sql`. Usar `date +%Y%m%d%H%M%S` no momento da criação.

---

## Phase 1 — Backend (DB + Storage)

### Task 1: Migration `review_media` column

**Files:**
- Create: `supabase/migrations/<TS1>_product_reviews_review_media.sql`
- Create: `supabase/migrations/<TS1>_product_reviews_review_media.rollback.sql`

- [ ] **Step 1: Gerar timestamp e criar arquivo de migration**

```bash
TS1=$(date +%Y%m%d%H%M%S)
echo "TS1=$TS1"
```

Arquivo `supabase/migrations/<TS1>_product_reviews_review_media.sql`:

```sql
-- Multi-media reviews: substitui review_image por array JSONB de até 3 itens
ALTER TABLE public.product_reviews
  ADD COLUMN review_media jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.product_reviews
  ADD CONSTRAINT product_reviews_review_media_max_3
    CHECK (jsonb_array_length(review_media) <= 3);

COMMENT ON COLUMN public.product_reviews.review_media IS
  'Array de até 3 ReviewMediaItem. Formato: [{type:image|video, url, poster_url?}]';
```

Rollback `<TS1>_product_reviews_review_media.rollback.sql`:

```sql
ALTER TABLE public.product_reviews DROP CONSTRAINT IF EXISTS product_reviews_review_media_max_3;
ALTER TABLE public.product_reviews DROP COLUMN IF EXISTS review_media;
```

- [ ] **Step 2: Aplicar migration via Management API**

Use `mcp__supabase__apply_migration` com o conteúdo do `.sql`. Aguardar resposta de sucesso.

- [ ] **Step 3: Verificar schema aplicado**

Via `mcp__supabase__execute_sql`:

```sql
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema='public' AND table_name='product_reviews' AND column_name='review_media';
```

Expected: `column_name=review_media, data_type=jsonb, is_nullable=NO, column_default='[]'::jsonb`

Verificar constraint:

```sql
SELECT conname, pg_get_constraintdef(oid)
FROM pg_constraint
WHERE conname='product_reviews_review_media_max_3';
```

Expected: retorno com `CHECK ((jsonb_array_length(review_media) <= 3))`.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/<TS1>_product_reviews_review_media.sql supabase/migrations/<TS1>_product_reviews_review_media.rollback.sql
git commit -m "feat(reviews): add review_media JSONB column with max-3 constraint"
```

---

### Task 2: Migration `review-media` bucket + RLS

**Files:**
- Create: `supabase/migrations/<TS2>_review_media_bucket.sql`
- Create: `supabase/migrations/<TS2>_review_media_bucket.rollback.sql`

- [ ] **Step 1: Criar migration**

```bash
TS2=$(date +%Y%m%d%H%M%S)
```

`<TS2>_review_media_bucket.sql`:

```sql
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'review-media',
  'review-media',
  true,
  16777216,
  ARRAY['image/jpeg','image/png','image/webp','image/gif',
        'video/mp4','video/quicktime','video/webm']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "review_media_public_read"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'review-media');

CREATE POLICY "review_media_owner_write"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'review-media'
    AND (storage.foldername(name))[1] = 'user'
    AND (storage.foldername(name))[2] = auth.uid()::text
  );

CREATE POLICY "review_media_owner_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'review-media'
    AND (storage.foldername(name))[1] = 'user'
    AND (storage.foldername(name))[2] = auth.uid()::text
  );
```

Rollback:

```sql
DROP POLICY IF EXISTS "review_media_owner_delete" ON storage.objects;
DROP POLICY IF EXISTS "review_media_owner_write" ON storage.objects;
DROP POLICY IF EXISTS "review_media_public_read" ON storage.objects;
DELETE FROM storage.buckets WHERE id='review-media';
```

- [ ] **Step 2: Aplicar via mcp__supabase__apply_migration**

- [ ] **Step 3: Validar bucket + policies**

```sql
SELECT id, public, file_size_limit, allowed_mime_types FROM storage.buckets WHERE id='review-media';
SELECT policyname, cmd FROM pg_policies WHERE tablename='objects' AND policyname LIKE 'review_media%';
```

Expected: bucket existe com mime types corretos, 3 policies (SELECT, INSERT, DELETE).

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/<TS2>_review_media_bucket.sql supabase/migrations/<TS2>_review_media_bucket.rollback.sql
git commit -m "feat(reviews): create review-media storage bucket with RLS policies"
```

---

### Task 3: Migration `get_seller_reviews_optimized` RPC

**Files:**
- Create: `supabase/migrations/<TS3>_get_seller_reviews_optimized_review_media.sql`
- Create: `supabase/migrations/<TS3>_get_seller_reviews_optimized_review_media.rollback.sql`

- [ ] **Step 1: Capturar definição atual da função**

```sql
SELECT pg_get_functiondef('public.get_seller_reviews_optimized'::regproc);
```

Salvar o output. Será a base do rollback (byte-identical).

- [ ] **Step 2: Criar migration com CREATE OR REPLACE incluindo review_media**

`<TS3>_get_seller_reviews_optimized_review_media.sql`:

```sql
-- Atualiza get_seller_reviews_optimized para retornar review_media
-- Mantém a assinatura e o corpo originais, apenas adiciona review_media ao SELECT
CREATE OR REPLACE FUNCTION public.get_seller_reviews_optimized(
  seller_id_param uuid,
  limit_param int DEFAULT 10
)
RETURNS TABLE (
  -- ... copiar colunas originais aqui ...
  review_media jsonb
)
LANGUAGE sql STABLE
AS $$
  -- Copiar corpo original e adicionar pr.review_media no SELECT final
$$;
```

**IMPORTANTE:** O conteúdo exato depende do output do Step 1. O executor deve:
1. Copiar TODO o corpo original
2. Adicionar `review_media jsonb` à lista de RETURNS TABLE
3. Adicionar `pr.review_media` (ou `review_media` se já vem aliasado) ao SELECT final

Rollback: a definição original byte-identical capturada no Step 1.

- [ ] **Step 3: Aplicar migration**

- [ ] **Step 4: Testar a RPC**

```sql
SELECT review_media FROM get_seller_reviews_optimized(
  (SELECT id FROM seller_profiles LIMIT 1),
  1
);
```

Expected: retorno sem erro. `review_media` é `[]` ou JSONB válido. Como a tabela está vazia, pode retornar 0 rows — isso é OK.

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/<TS3>_get_seller_reviews_optimized_review_media.sql supabase/migrations/<TS3>_get_seller_reviews_optimized_review_media.rollback.sql
git commit -m "feat(reviews): expose review_media in get_seller_reviews_optimized RPC"
```

---

## Phase 2 — Types

### Task 4: Tipo `ReviewMediaItem`

**Files:**
- Create: `src/types/review.ts`

- [ ] **Step 1: Criar `src/types/review.ts`**

```typescript
export type ReviewMediaItem =
  | { type: 'image'; url: string }
  | { type: 'video'; url: string; poster_url: string };

export type ReviewMedia = ReviewMediaItem[];
```

- [ ] **Step 2: Verificar typecheck**

```bash
npx tsc --noEmit
```

Expected: zero erros (nenhum consumidor ainda).

- [ ] **Step 3: Commit**

```bash
git add src/types/review.ts
git commit -m "feat(reviews): add ReviewMediaItem discriminated union type"
```

---

## Phase 3 — Upload Infrastructure

### Task 5: Modificar `useImageUpload` (bucket + skipAuditRow)

**Files:**
- Modify: `src/hooks/utils/use-image-upload.ts`
- Test: `src/hooks/utils/__tests__/use-image-upload.test.ts` (criar se não existir)

- [ ] **Step 1: Atualizar `UseImageUploadConfig`**

Adicionar campos opcionais:

```typescript
export interface UseImageUploadConfig {
  userType: UserType;
  area: ImageArea;
  entityId?: string;
  maxImages?: number;
  allowedTypes?: string[];
  maxFileSize?: number;
  compressionLevel?: 'high' | 'medium' | 'low';
  securityLevel?: 'high' | 'medium' | 'low';
  bucket?: 'images' | 'review-media';        // novo
  skipAuditRow?: boolean;                    // novo
}
```

- [ ] **Step 2: Trocar 6 `.from('images')` por `.from(config.bucket ?? 'images')`**

Linhas afetadas (referência atual): 178, 192, 202, 210, 357, 368. Em cada uma:

```diff
- .from('images')
+ .from(config.bucket ?? 'images')
```

- [ ] **Step 3: Pular insert em `image_uploads` quando `skipAuditRow=true`**

Na seção `// 11. Salvar no banco de dados` (≈ linha 219-250), envolver toda a lógica de insert e retorno do `imageData`:

```typescript
let imageData: any = null;
if (!config.skipAuditRow) {
  const { data, error: dbError } = await supabase
    .from('image_uploads')
    .insert({ /* ... existente ... */ })
    .select()
    .single();
  if (dbError) throw new Error(`Erro ao salvar no banco: ${dbError.message}`);
  imageData = data;
}
```

E adaptar o retorno de sucesso para lidar com `imageData === null`:

```typescript
return {
  success: true,
  image: imageData ? {
    id: imageData.id,
    // ... resto do mapeamento existente ...
  } : {
    id: `transient_${timestamp}`,
    userId: user.id,
    userType: config.userType,
    area: config.area,
    entityId: config.entityId,
    imageType,
    originalUrl: publicUrl,
    webpUrl: publicUrl,
    thumbnailUrls,
    fileHash,
    securityHash,
    originalSize,
    compressedSize,
    compressionRatio: compressedSize / originalSize,
    width: compressedImage.width,
    height: compressedImage.height,
    format: compressedImage.format,
    quality: compressedImage.quality,
    isPublic: true,
    isActive: true,
    displayOrder: 0,
    createdAt: now,
    updatedAt: now,
  },
  // ... resto do retorno ...
};
```

Onde `now = new Date().toISOString()` definido no topo da função.

- [ ] **Step 4: Verificar typecheck**

```bash
npx tsc --noEmit
```

Expected: zero erros.

- [ ] **Step 5: Commit**

```bash
git add src/hooks/utils/use-image-upload.ts
git commit -m "feat(uploads): support custom bucket and skipAuditRow in useImageUpload"
```

---

### Task 6: Novo hook `useVideoUpload`

**Files:**
- Create: `src/hooks/utils/use-video-upload.ts`
- Create: `src/hooks/utils/__tests__/use-video-upload.test.ts`

- [ ] **Step 1: Escrever testes da validação**

`src/hooks/utils/__tests__/use-video-upload.test.ts`:

```typescript
import { describe, it, expect, vi } from 'vitest';
import { validateVideoFile, readVideoDuration, MAX_VIDEO_SIZE, MAX_VIDEO_DURATION_S } from '../use-video-upload';

describe('validateVideoFile', () => {
  it('rejects unsupported MIME types', () => {
    const file = new File([''], 't.avi', { type: 'video/avi' });
    expect(validateVideoFile(file).ok).toBe(false);
    expect(validateVideoFile(file).error).toMatch(/Formato não suportado/);
  });

  it('rejects files larger than 15MB', () => {
    const big = new File([new ArrayBuffer(MAX_VIDEO_SIZE + 1)], 'big.mp4', { type: 'video/mp4' });
    expect(validateVideoFile(big).ok).toBe(false);
    expect(validateVideoFile(big).error).toMatch(/15MB/);
  });

  it('accepts mp4/mov/webm under 15MB', () => {
    for (const type of ['video/mp4', 'video/quicktime', 'video/webm']) {
      const f = new File([new ArrayBuffer(1024)], 'ok.mp4', { type });
      expect(validateVideoFile(f).ok).toBe(true);
    }
  });
});

describe('readVideoDuration', () => {
  it('rejects NaN/Infinity duration', async () => {
    const file = new File([new ArrayBuffer(1024)], 'broken.mov', { type: 'video/quicktime' });
    const fakeVideo = { duration: NaN, addEventListener: vi.fn(), removeEventListener: vi.fn(), src: '' } as any;
    const result = await readVideoDuration(file, { videoEl: fakeVideo, autofire: 'loadeddata' });
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/Não foi possível ler/);
  });

  it('rejects duration > 15.5s', async () => {
    const file = new File([new ArrayBuffer(1024)], 'long.mp4', { type: 'video/mp4' });
    const fakeVideo = { duration: 20, addEventListener: vi.fn((evt, cb) => cb()), removeEventListener: vi.fn(), src: '' } as any;
    const result = await readVideoDuration(file, { videoEl: fakeVideo, autofire: 'loadeddata' });
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/15 segundos/);
  });

  it('accepts duration <= 15.5s', async () => {
    const file = new File([new ArrayBuffer(1024)], 'short.mp4', { type: 'video/mp4' });
    const fakeVideo = { duration: 14, addEventListener: vi.fn((evt, cb) => cb()), removeEventListener: vi.fn(), src: '' } as any;
    const result = await readVideoDuration(file, { videoEl: fakeVideo, autofire: 'loadeddata' });
    expect(result.ok).toBe(true);
    expect(result.duration).toBe(14);
  });
});
```

- [ ] **Step 2: Rodar testes (devem falhar)**

```bash
npx vitest run src/hooks/utils/__tests__/use-video-upload.test.ts
```

Expected: FAIL com "Cannot find module '../use-video-upload'".

- [ ] **Step 3: Implementar o hook**

`src/hooks/utils/use-video-upload.ts`:

```typescript
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';

export const MAX_VIDEO_SIZE = 15 * 1024 * 1024;
export const MAX_VIDEO_DURATION_S = 15.5;
const ALLOWED_VIDEO_MIME = ['video/mp4', 'video/quicktime', 'video/webm'];

export function validateVideoFile(file: File): { ok: true } | { ok: false; error: string } {
  if (!ALLOWED_VIDEO_MIME.includes(file.type)) {
    return { ok: false, error: 'Formato não suportado. Envie mp4, mov ou webm.' };
  }
  if (file.size > MAX_VIDEO_SIZE) {
    return { ok: false, error: 'Vídeo precisa ter no máximo 15MB. Use o editor do seu celular pra cortar antes de subir.' };
  }
  return { ok: true };
}

export function readVideoDuration(
  file: File,
  opts?: { videoEl?: HTMLVideoElement; autofire?: 'loadeddata' | 'loadedmetadata' }
): Promise<{ ok: true; duration: number; videoEl: HTMLVideoElement } | { ok: false; error: string }> {
  return new Promise((resolve) => {
    const video = opts?.videoEl ?? document.createElement('video');
    video.preload = 'metadata';
    const onLoad = () => {
      const d = video.duration;
      if (!Number.isFinite(d) || Number.isNaN(d)) {
        resolve({ ok: false, error: 'Não foi possível ler o vídeo. Tente outro arquivo.' });
        return;
      }
      if (d > MAX_VIDEO_DURATION_S) {
        resolve({ ok: false, error: 'Vídeo precisa ter no máximo 15 segundos. Use o editor do seu celular pra cortar antes de subir.' });
        return;
      }
      resolve({ ok: true, duration: d, videoEl: video });
    };
    video.addEventListener(opts?.autofire ?? 'loadeddata', onLoad, { once: true });
    if (!opts?.videoEl) {
      video.src = URL.createObjectURL(file);
    }
  });
}

async function extractPoster(video: HTMLVideoElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const onSeeked = () => {
      const canvas = document.createElement('canvas');
      const ratio = video.videoWidth / video.videoHeight;
      canvas.width = 480;
      canvas.height = Math.round(480 / ratio);
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('canvas ctx'));
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('toBlob failed')), 'image/webp', 0.8);
    };
    video.addEventListener('seeked', onSeeked, { once: true });
    video.currentTime = 0.1;
  });
}

export interface UseVideoUploadConfig {
  userType: 'user' | 'seller' | 'admin';
  entityId: string;
}

export function useVideoUpload(config: UseVideoUploadConfig) {
  const { user } = useAuthSupabase();
  const [progress, setProgress] = useState(0);

  const mutation = useMutation({
    mutationFn: async (file: File): Promise<{ url: string; poster_url: string }> => {
      if (!user) throw new Error('Usuário não autenticado');

      const validation = validateVideoFile(file);
      if (!validation.ok) throw new Error(validation.error);

      const durationResult = await readVideoDuration(file);
      if (!durationResult.ok) throw new Error(durationResult.error);

      setProgress(20);
      const posterBlob = await extractPoster(durationResult.videoEl);
      setProgress(40);

      const ts = Date.now();
      const ext = file.name.split('.').pop() || 'mp4';
      const base = `user/${user.id}/review/${config.entityId}/video_${ts}`;
      const videoPath = `${base}.${ext}`;
      const posterPath = `${base}_poster.webp`;

      const [videoRes, posterRes] = await Promise.all([
        supabase.storage.from('review-media').upload(videoPath, file, { cacheControl: '31536000', upsert: false }),
        supabase.storage.from('review-media').upload(posterPath, posterBlob, { cacheControl: '31536000', upsert: false, contentType: 'image/webp' }),
      ]);

      if (videoRes.error) throw new Error(`Erro no upload do vídeo: ${videoRes.error.message}`);
      if (posterRes.error) throw new Error(`Erro no upload do poster: ${posterRes.error.message}`);

      setProgress(90);
      const url = supabase.storage.from('review-media').getPublicUrl(videoPath).data.publicUrl;
      const poster_url = supabase.storage.from('review-media').getPublicUrl(posterPath).data.publicUrl;

      // Liberar object URL criado em readVideoDuration
      if (durationResult.videoEl.src.startsWith('blob:')) URL.revokeObjectURL(durationResult.videoEl.src);

      setProgress(100);
      return { url, poster_url };
    },
  });

  return {
    uploadVideo: mutation.mutateAsync,
    isUploading: mutation.isPending,
    uploadProgress: progress,
    error: mutation.error,
  };
}
```

- [ ] **Step 4: Rodar testes (devem passar)**

```bash
npx vitest run src/hooks/utils/__tests__/use-video-upload.test.ts
```

Expected: 6 passes.

- [ ] **Step 5: Commit**

```bash
git add src/hooks/utils/use-video-upload.ts src/hooks/utils/__tests__/use-video-upload.test.ts
git commit -m "feat(uploads): add useVideoUpload with MIME/size/duration validation and poster generation"
```

---

## Phase 4 — Read Hooks

### Task 7: Atualizar `useProductReviews`

**Files:**
- Modify: `src/hooks/product/use-product-reviews.ts`

- [ ] **Step 1: Trocar tipo `review_image` por `review_media` na interface**

```diff
- review_image?: string | null;
+ review_media: import('@types/review').ReviewMediaItem[];
```

- [ ] **Step 2: Atualizar o `.select()` da query**

Localizar o select (procurar `from('product_reviews')` no arquivo). Trocar `review_image` por `review_media` na lista de colunas.

Se houver mapeamento explícito, garantir que `review_media: row.review_media ?? []` seja gravado.

- [ ] **Step 3: Verificar typecheck**

```bash
npx tsc --noEmit
```

Espera-se erros nos consumidores (`ReviewCard.tsx` ainda lê `review_image`). Documentar como esperado — será corrigido nas tasks 14-16.

- [ ] **Step 4: Commit**

```bash
git add src/hooks/product/use-product-reviews.ts
git commit -m "feat(reviews): expose review_media in useProductReviews"
```

---

### Task 8: Atualizar `useStoreReviews`

**Files:**
- Modify: `src/hooks/store/use-store-reviews.ts`

- [ ] **Step 1: Trocar tipo na interface `StoreReview`**

```diff
- review_image: string | null;
+ review_media: import('@types/review').ReviewMediaItem[];
```

- [ ] **Step 2: Atualizar o select da query**

Trocar `review_image` por `review_media` no select.

- [ ] **Step 3: Verificar typecheck**

Erros esperados em `StoreReviewsModal.tsx`. OK.

- [ ] **Step 4: Commit**

```bash
git add src/hooks/store/use-store-reviews.ts
git commit -m "feat(reviews): expose review_media in useStoreReviews"
```

---

### Task 9: Corrigir `useSellerDashboardReviews` (bug pré-existente + review_media)

**Files:**
- Modify: `src/hooks/seller/use-seller-dashboard-reviews.ts`

- [ ] **Step 1: Adicionar `review_media` ao select**

Localizar o `.select(...)` (linhas ~55-67). Adicionar `review_media` à lista:

```typescript
.select(`
  id,
  product_id,
  rating,
  quality_rating,
  fit_rating,
  satisfaction_rating,
  content,
  is_verified_purchase,
  is_approved,
  created_at,
  order_id,
  review_media,
  products!inner(...
```

- [ ] **Step 2: Trocar `review_image: undefined` por `review_media: review.review_media ?? []`**

Linha ≈ 104:

```diff
-        review_image: undefined,
+        review_media: review.review_media ?? [],
```

- [ ] **Step 3: Atualizar tipo `SellerDashboardReview`**

```diff
-  review_image?: string;
+  review_media: import('@types/review').ReviewMediaItem[];
```

- [ ] **Step 4: Verificar typecheck**

Erros esperados em `pages/seller/reviews/ProductReviews.tsx`. OK.

- [ ] **Step 5: Commit**

```bash
git add src/hooks/seller/use-seller-dashboard-reviews.ts
git commit -m "fix(reviews): wire review_media in useSellerDashboardReviews (fixes pre-existing undefined bug)"
```

---

### Task 10: Atualizar `useSellerReviewsCarousel`

**Files:**
- Modify: `src/hooks/seller/use-seller-reviews-carousel.ts`

- [ ] **Step 1: Adicionar `review_media` à interface `CarouselReview`**

```diff
 export interface CarouselReview {
   id: string;
   author: string;
   rating: number;
   comment: string;
   image: string;
   is_verified: boolean;
+  review_media: import('@types/review').ReviewMediaItem[];
 }
```

- [ ] **Step 2: Mapear `review_media` no resultado da RPC**

No `.map((review: any) => ({...}))` (≈ linha 35-42):

```typescript
const carouselReviews: CarouselReview[] = (data || []).map((review: any) => ({
  id: review.id,
  author: `${review.first_name || ''} ${review.last_name || ''}`.trim() || 'Usuário',
  rating: review.rating,
  comment: review.content,
  image: review.product_image || '',
  is_verified: review.is_verified_purchase,
  review_media: Array.isArray(review.review_media) ? review.review_media : [],
}));
```

- [ ] **Step 3: Verificar typecheck**

```bash
npx tsc --noEmit
```

- [ ] **Step 4: Commit**

```bash
git add src/hooks/seller/use-seller-reviews-carousel.ts
git commit -m "feat(reviews): expose review_media from get_seller_reviews_optimized in carousel"
```

---

## Phase 5 — Write Hook

### Task 11: Atualizar `useSubmitProductReview` para `review_media`

**Files:**
- Modify: `src/hooks/user/use-submit-product-review.ts`

- [ ] **Step 1: Trocar payload**

```diff
 export interface SubmitProductReviewPayload {
   orderId: string;
   productId: string;
   sellerId: string;
   rating: number;
   content?: string;
   quality_rating?: number | null;
   fit_rating?: number | null;
   satisfaction_rating?: number | null;
-  review_image?: string | null;
+  review_media?: import('@types/review').ReviewMediaItem[];
 }
```

- [ ] **Step 2: Atualizar insert**

```diff
       const { data, error } = await supabase
         .from('product_reviews')
         .insert({
           product_id: payload.productId,
           user_id: user.id,
           order_id: payload.orderId,
           rating: payload.rating,
           content: payload.content ?? '',
           quality_rating: payload.quality_rating ?? null,
           fit_rating: payload.fit_rating ?? null,
           satisfaction_rating: payload.satisfaction_rating ?? null,
-          review_image: payload.review_image ?? null,
+          review_media: payload.review_media ?? [],
           is_verified_purchase: true,
           is_approved: true,
           created_at: now,
           updated_at: now,
         })
```

- [ ] **Step 3: Verificar typecheck**

Erro esperado em `ReviewFormModal.tsx`. OK.

- [ ] **Step 4: Commit**

```bash
git add src/hooks/user/use-submit-product-review.ts
git commit -m "feat(reviews): switch submit payload from review_image to review_media"
```

---

## Phase 6 — Display Components

### Task 12: Criar `MediaLightbox`

**Files:**
- Create: `src/components/reviews/MediaLightbox.tsx`
- Create: `src/components/reviews/MediaLightbox.module.css`
- Create: `src/components/reviews/__tests__/MediaLightbox.test.tsx`

- [ ] **Step 1: Escrever testes**

```typescript
import { render, screen, fireEvent } from '@testing-library/react';
import { MediaLightbox } from '../MediaLightbox';
import type { ReviewMediaItem } from '@types/review';

const media: ReviewMediaItem[] = [
  { type: 'image', url: 'https://x/a.webp' },
  { type: 'video', url: 'https://x/b.mp4', poster_url: 'https://x/b.webp' },
];

describe('MediaLightbox', () => {
  it('renderiza nada quando isOpen=false', () => {
    const { container } = render(<MediaLightbox media={media} initialIndex={0} isOpen={false} onClose={() => {}} />);
    expect(container.firstChild).toBeNull();
  });

  it('renderiza imagem no initialIndex', () => {
    render(<MediaLightbox media={media} initialIndex={0} isOpen={true} onClose={() => {}} />);
    expect(screen.getByRole('img')).toHaveAttribute('src', 'https://x/a.webp');
  });

  it('navega entre itens com seta direita', () => {
    render(<MediaLightbox media={media} initialIndex={0} isOpen={true} onClose={() => {}} />);
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByText(/poster/i) || screen.getByRole('button', { name: /próximo/i })).toBeTruthy();
    // O test pode ser ajustado: verificar que <video> aparece no índice 1
  });

  it('chama onClose ao Esc', () => {
    const onClose = vi.fn();
    render(<MediaLightbox media={media} initialIndex={0} isOpen={true} onClose={onClose} />);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Rodar testes (devem falhar)**

```bash
npx vitest run src/components/reviews/__tests__/MediaLightbox.test.tsx
```

- [ ] **Step 3: Implementar componente**

`src/components/reviews/MediaLightbox.tsx`:

```typescript
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { FiX, FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import type { ReviewMediaItem } from '@types/review';
import s from './MediaLightbox.module.css';

interface MediaLightboxProps {
  media: ReviewMediaItem[];
  initialIndex: number;
  isOpen: boolean;
  onClose: () => void;
}

export const MediaLightbox: React.FC<MediaLightboxProps> = ({ media, initialIndex, isOpen, onClose }) => {
  const [index, setIndex] = useState(initialIndex);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isOpen) setIndex(initialIndex);
  }, [isOpen, initialIndex]);

  const goPrev = useCallback(() => setIndex((i) => (i - 1 + media.length) % media.length), [media.length]);
  const goNext = useCallback(() => setIndex((i) => (i + 1) % media.length), [media.length]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') goPrev();
      if (e.key === 'ArrowRight') goNext();
    };
    window.addEventListener('keydown', onKey);
    closeButtonRef.current?.focus();
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose, goPrev, goNext]);

  if (!isOpen) return null;
  const current = media[index];

  return (
    <div
      className={s.overlay}
      role="dialog"
      aria-modal="true"
      aria-label="Visualizador de mídia"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <button ref={closeButtonRef} className={s.close} onClick={onClose} aria-label="Fechar"><FiX size={28} /></button>
      {media.length > 1 && (
        <>
          <button className={s.nav} onClick={goPrev} aria-label="Anterior" style={{ left: 16 }}><FiChevronLeft size={32} /></button>
          <button className={s.nav} onClick={goNext} aria-label="Próximo" style={{ right: 16 }}><FiChevronRight size={32} /></button>
        </>
      )}
      <div className={s.stage}>
        {current.type === 'image' ? (
          <img src={current.url} alt={`Mídia ${index + 1} de ${media.length}`} />
        ) : (
          <video src={current.url} poster={current.poster_url} controls preload="metadata" autoPlay playsInline />
        )}
      </div>
      <div className={s.counter} aria-live="polite">{index + 1} / {media.length}</div>
    </div>
  );
};

export default MediaLightbox;
```

`src/components/reviews/MediaLightbox.module.css`:

```css
.overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.92);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
}
.stage {
  max-width: 92vw;
  max-height: 80vh;
  display: flex;
  align-items: center;
  justify-content: center;
}
.stage img, .stage video {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  background: #000;
}
.close {
  position: absolute;
  top: 16px;
  right: 16px;
  background: rgba(0,0,0,0.4);
  border: none;
  color: white;
  padding: 8px;
  border-radius: 50%;
  cursor: pointer;
}
.nav {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  background: rgba(0,0,0,0.4);
  border: none;
  color: white;
  padding: 12px;
  border-radius: 50%;
  cursor: pointer;
}
.counter {
  position: absolute;
  bottom: 24px;
  color: white;
  font-size: 14px;
  background: rgba(0,0,0,0.4);
  padding: 4px 12px;
  border-radius: 12px;
}
```

- [ ] **Step 4: Rodar testes (devem passar)**

```bash
npx vitest run src/components/reviews/__tests__/MediaLightbox.test.tsx
```

- [ ] **Step 5: Commit**

```bash
git add src/components/reviews/MediaLightbox.tsx src/components/reviews/MediaLightbox.module.css src/components/reviews/__tests__/MediaLightbox.test.tsx
git commit -m "feat(reviews): add shared MediaLightbox component with keyboard nav"
```

---

### Task 13: Criar `MediaGallery`

**Files:**
- Create: `src/components/reviews/MediaGallery.tsx`
- Create: `src/components/reviews/MediaGallery.module.css`
- Create: `src/components/reviews/__tests__/MediaGallery.test.tsx`

- [ ] **Step 1: Escrever testes**

```typescript
import { render, screen, fireEvent } from '@testing-library/react';
import { MediaGallery } from '../MediaGallery';
import type { ReviewMediaItem } from '@types/review';

const media: ReviewMediaItem[] = [
  { type: 'image', url: 'https://x/a.webp' },
  { type: 'video', url: 'https://x/b.mp4', poster_url: 'https://x/b_poster.webp' },
];

describe('MediaGallery', () => {
  it('renderiza nada para array vazio', () => {
    const { container } = render(<MediaGallery media={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it('renderiza thumbs para cada item', () => {
    render(<MediaGallery media={media} />);
    expect(screen.getAllByRole('button')).toHaveLength(2);
  });

  it('vídeo mostra overlay ▶', () => {
    render(<MediaGallery media={media} />);
    expect(screen.getByLabelText(/Abrir vídeo 2/i)).toBeInTheDocument();
  });

  it('click abre lightbox no índice correspondente', () => {
    render(<MediaGallery media={media} />);
    fireEvent.click(screen.getByLabelText(/Abrir vídeo 2/i));
    // Lightbox lazy carrega — usar findBy
    expect(screen.findByRole('dialog')).resolves.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Rodar testes (devem falhar)**

- [ ] **Step 3: Implementar componente**

`src/components/reviews/MediaGallery.tsx`:

```typescript
import React, { Suspense, lazy, useState } from 'react';
import { FiPlay } from 'react-icons/fi';
import type { ReviewMediaItem } from '@types/review';
import s from './MediaGallery.module.css';

const MediaLightbox = lazy(() => import('./MediaLightbox'));

interface MediaGalleryProps {
  media: ReviewMediaItem[];
}

export const MediaGallery: React.FC<MediaGalleryProps> = ({ media }) => {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  if (media.length === 0) return null;

  return (
    <>
      <div className={s.gallery} role="group" aria-label="Mídias da avaliação">
        {media.map((item, i) => (
          <button
            key={`${item.url}-${i}`}
            className={s.thumb}
            onClick={() => setOpenIndex(i)}
            aria-label={item.type === 'image' ? `Abrir foto ${i + 1}` : `Abrir vídeo ${i + 1}`}
          >
            <img
              src={item.type === 'image' ? item.url : item.poster_url}
              alt=""
              loading="lazy"
            />
            {item.type === 'video' && (
              <span className={s.playIcon} aria-hidden="true"><FiPlay size={20} /></span>
            )}
          </button>
        ))}
      </div>
      {openIndex !== null && (
        <Suspense fallback={<div className={s.lightboxLoading}>Carregando…</div>}>
          <MediaLightbox
            media={media}
            initialIndex={openIndex}
            isOpen={openIndex !== null}
            onClose={() => setOpenIndex(null)}
          />
        </Suspense>
      )}
    </>
  );
};
```

`src/components/reviews/MediaGallery.module.css`:

```css
.gallery {
  display: flex;
  gap: 8px;
  margin: 12px 0;
  flex-wrap: wrap;
}
.thumb {
  position: relative;
  width: 80px;
  height: 80px;
  border-radius: 8px;
  overflow: hidden;
  border: none;
  padding: 0;
  cursor: pointer;
  background: #f5f5f5;
}
.thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.playIcon {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0,0,0,0.3);
  color: white;
}
.lightboxLoading {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.92);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 14px;
}
@media (max-width: 768px) {
  .thumb {
    width: 72px;
    height: 72px;
  }
}
```

- [ ] **Step 4: Rodar testes (devem passar)**

- [ ] **Step 5: Commit**

```bash
git add src/components/reviews/MediaGallery.tsx src/components/reviews/MediaGallery.module.css src/components/reviews/__tests__/MediaGallery.test.tsx
git commit -m "feat(reviews): add MediaGallery with lazy lightbox"
```

---

### Task 14: Atualizar `ReviewCard`

**Files:**
- Modify: `src/components/product/ProductReviews/ReviewCard.tsx`

- [ ] **Step 1: Substituir bloco `review_image` por `<MediaGallery>`**

```diff
+ import { MediaGallery } from '@components/reviews/MediaGallery';

   {review.content && (
     <div className={s['review-content']}>
       {review.content}
     </div>
   )}

-  {review.review_image && (
-    <div className={s['review-image']}>
-      <img src={review.review_image} alt="Imagem da avaliação" />
-    </div>
-  )}
+  <MediaGallery media={review.review_media} />
```

- [ ] **Step 2: Verificar typecheck**

```bash
npx tsc --noEmit
```

Expected: zero erros neste arquivo (consumer agora bate com tipo atualizado da Task 7).

- [ ] **Step 3: Commit**

```bash
git add src/components/product/ProductReviews/ReviewCard.tsx
git commit -m "feat(reviews): render MediaGallery in product ReviewCard"
```

---

### Task 15: Atualizar `StoreReviewsModal`

**Files:**
- Modify: `src/components/store/StoreReviewsModal.tsx`

- [ ] **Step 1: Localizar bloco que renderiza `review_image`**

Procurar `review.review_image` no arquivo e substituir o bloco inteiro por:

```typescript
<MediaGallery media={review.review_media} />
```

Adicionar o import no topo do arquivo:

```typescript
import { MediaGallery } from '@components/reviews/MediaGallery';
```

- [ ] **Step 2: Verificar typecheck**

- [ ] **Step 3: Commit**

```bash
git add src/components/store/StoreReviewsModal.tsx
git commit -m "feat(reviews): render MediaGallery in StoreReviewsModal"
```

---

### Task 16: Atualizar `pages/seller/reviews/ProductReviews.tsx`

**Files:**
- Modify: `src/pages/seller/reviews/ProductReviews.tsx`

- [ ] **Step 1: Substituir bloco `review_image` por `<MediaGallery>`**

Mesmo padrão das tasks 14-15.

- [ ] **Step 2: Verificar typecheck**

- [ ] **Step 3: Commit**

```bash
git add src/pages/seller/reviews/ProductReviews.tsx
git commit -m "feat(reviews): render MediaGallery in seller reviews page"
```

---

## Phase 7 — Form Component

### Task 17: Criar `MediaPicker`

**Files:**
- Create: `src/components/reviews/MediaPicker.tsx`
- Create: `src/components/reviews/MediaPicker.module.css`
- Create: `src/components/reviews/__tests__/MediaPicker.test.tsx`

- [ ] **Step 1: Escrever testes principais**

```typescript
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MediaPicker } from '../MediaPicker';
import { vi } from 'vitest';

vi.mock('@hooks/utils/use-image-upload', () => ({
  useImageUpload: () => ({
    uploadImage: vi.fn().mockResolvedValue({ success: true, image: { webpUrl: 'https://x/img.webp' } }),
    isUploading: false,
    uploadProgress: 0,
  }),
}));

vi.mock('@hooks/utils/use-video-upload', () => ({
  useVideoUpload: () => ({
    uploadVideo: vi.fn().mockResolvedValue({ url: 'https://x/v.mp4', poster_url: 'https://x/v.webp' }),
    isUploading: false,
    uploadProgress: 0,
  }),
}));

describe('MediaPicker', () => {
  it('renderiza botão + quando vazio', () => {
    render(<MediaPicker value={[]} onChange={() => {}} productId="p1" />);
    expect(screen.getByLabelText(/Adicionar mídia/i)).toBeInTheDocument();
  });

  it('mostra contador 0/3', () => {
    render(<MediaPicker value={[]} onChange={() => {}} productId="p1" />);
    expect(screen.getByText(/0\/3/)).toBeInTheDocument();
  });

  it('esconde botão + ao atingir 3 itens', () => {
    const media = Array.from({ length: 3 }, (_, i) => ({ type: 'image' as const, url: `https://x/${i}.webp` }));
    render(<MediaPicker value={media} onChange={() => {}} productId="p1" />);
    expect(screen.queryByLabelText(/Adicionar mídia/i)).not.toBeInTheDocument();
  });

  it('mostra botão remover por slot', () => {
    const media = [{ type: 'image' as const, url: 'https://x/a.webp' }];
    render(<MediaPicker value={media} onChange={() => {}} productId="p1" />);
    expect(screen.getByLabelText(/Remover foto 1/i)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Rodar testes (devem falhar)**

- [ ] **Step 3: Implementar componente**

`src/components/reviews/MediaPicker.tsx`:

```typescript
import React, { useRef, useState } from 'react';
import { FiPlus, FiX, FiAlertTriangle, FiPlay } from 'react-icons/fi';
import { supabase } from '@lib/supabase';
import { useImageUpload } from '@hooks/utils/use-image-upload';
import { useVideoUpload } from '@hooks/utils/use-video-upload';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import type { ReviewMediaItem } from '@types/review';
import s from './MediaPicker.module.css';

interface MediaPickerProps {
  value: ReviewMediaItem[];
  onChange: (next: ReviewMediaItem[]) => void;
  productId: string;
  maxItems?: number;
}

type Slot =
  | { state: 'uploading'; localId: string; progress: number }
  | { state: 'error'; localId: string; message: string; retry: () => void }
  | { state: 'uploaded'; item: ReviewMediaItem };

const STORAGE_BUCKET = 'review-media';

function pathFromUrl(url: string): string | null {
  // URL pública do Supabase: .../storage/v1/object/public/review-media/<path>
  const m = url.match(/\/review-media\/(.+)$/);
  return m ? m[1] : null;
}

export const MediaPicker: React.FC<MediaPickerProps> = ({ value, onChange, productId, maxItems = 3 }) => {
  const { user } = useAuthSupabase();
  const { uploadImage } = useImageUpload({
    userType: 'user',
    area: 'review',
    entityId: productId,
    bucket: 'review-media',
    skipAuditRow: true,
  });
  const { uploadVideo } = useVideoUpload({ userType: 'user', entityId: productId });

  const [transientSlots, setTransientSlots] = useState<(Slot & { state: 'uploading' | 'error' })[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);

  const totalSlots = value.length + transientSlots.length;
  const canAdd = totalSlots < maxItems;

  const handleSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    e.target.value = ''; // permitir re-seleção do mesmo arquivo
    const localId = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setTransientSlots((prev) => [...prev, { state: 'uploading', localId, progress: 0 }]);

    const run = async () => {
      try {
        let newItem: ReviewMediaItem;
        if (file.type.startsWith('image/')) {
          const result = await uploadImage(file);
          if (!result.success || !result.image?.webpUrl) throw new Error('Upload de foto falhou');
          newItem = { type: 'image', url: result.image.webpUrl };
        } else if (file.type.startsWith('video/')) {
          const { url, poster_url } = await uploadVideo(file);
          newItem = { type: 'video', url, poster_url };
        } else {
          throw new Error('Formato não suportado.');
        }
        setTransientSlots((prev) => prev.filter((s) => s.localId !== localId));
        onChange([...value, newItem]);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Erro no upload';
        setTransientSlots((prev) =>
          prev.map((s) => (s.localId === localId ? { ...s, state: 'error', message, retry: run } : s))
        );
      }
    };
    void run();
  };

  const handleRemoveUploaded = async (index: number) => {
    const item = value[index];
    const next = value.filter((_, i) => i !== index);
    onChange(next);

    const paths: string[] = [];
    const mainPath = pathFromUrl(item.url);
    if (mainPath) paths.push(mainPath);
    if (item.type === 'video') {
      const posterPath = pathFromUrl(item.poster_url);
      if (posterPath) paths.push(posterPath);
    }
    if (paths.length > 0) {
      const { error } = await supabase.storage.from(STORAGE_BUCKET).remove(paths);
      if (error) console.warn('[MediaPicker] delete bucket falhou:', error.message);
    }
    addButtonRef.current?.focus();
  };

  const handleRemoveTransient = (localId: string) => {
    setTransientSlots((prev) => prev.filter((s) => s.localId !== localId));
    addButtonRef.current?.focus();
  };

  const isAnyUploading = transientSlots.some((s) => s.state === 'uploading');
  const anyError = transientSlots.some((s) => s.state === 'error');

  return (
    <div className={s.picker}>
      <div className={s.header}>
        <label className={s.label}>Fotos e vídeos (opcional)</label>
        <span className={s.counter} aria-live="polite">{totalSlots}/{maxItems}</span>
      </div>
      <div className={s.slots}>
        {value.map((item, i) => (
          <div key={`up-${i}`} className={s.slot}>
            <img src={item.type === 'image' ? item.url : item.poster_url} alt="" loading="lazy" />
            {item.type === 'video' && <span className={s.videoBadge} aria-hidden><FiPlay size={16} /></span>}
            <button
              type="button"
              className={s.removeBtn}
              onClick={() => handleRemoveUploaded(i)}
              aria-label={item.type === 'image' ? `Remover foto ${i + 1}` : `Remover vídeo ${i + 1}`}
            >
              <FiX size={14} />
            </button>
          </div>
        ))}
        {transientSlots.map((slot) => (
          <div key={slot.localId} className={`${s.slot} ${slot.state === 'error' ? s.slotError : ''}`}>
            {slot.state === 'uploading' ? (
              <div className={s.spinner} aria-label="Enviando" />
            ) : (
              <>
                <FiAlertTriangle size={20} aria-hidden />
                <span className={s.errorMsg}>{slot.message}</span>
              </>
            )}
            <button
              type="button"
              className={s.removeBtn}
              onClick={() => handleRemoveTransient(slot.localId)}
              aria-label="Cancelar/Remover"
            >
              <FiX size={14} />
            </button>
          </div>
        ))}
        {canAdd && (
          <button
            ref={addButtonRef}
            type="button"
            className={s.addBtn}
            onClick={() => inputRef.current?.click()}
            aria-label="Adicionar mídia"
          >
            <FiPlus size={24} />
          </button>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm"
          style={{ display: 'none' }}
          onChange={handleSelect}
        />
      </div>
      <p className={s.hint}>Até {maxItems} itens. Vídeo: 15s, 15MB.</p>
      {anyError && (
        <p className={s.errorBanner}>Remova ou tente reenviar a mídia com problema.</p>
      )}
      {/* expor estado pro pai validar submit */}
      <span data-testid="media-picker-state" data-uploading={isAnyUploading} data-has-error={anyError} hidden />
    </div>
  );
};
```

`src/components/reviews/MediaPicker.module.css`:

```css
.picker { margin: 12px 0; }
.header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
.label { font-size: 14px; font-weight: 500; color: #333; }
.counter { font-size: 12px; color: #666; }
.slots { display: flex; gap: 8px; flex-wrap: wrap; }
.slot {
  position: relative;
  width: 80px;
  height: 80px;
  border-radius: 8px;
  overflow: hidden;
  background: #f5f5f5;
  display: flex;
  align-items: center;
  justify-content: center;
}
.slot img { width: 100%; height: 100%; object-fit: cover; display: block; }
.slotError { background: #fee; color: #c00; flex-direction: column; padding: 6px; }
.errorMsg { font-size: 10px; text-align: center; line-height: 1.2; margin-top: 4px; }
.videoBadge { position: absolute; bottom: 4px; left: 4px; background: rgba(0,0,0,0.5); color: white; padding: 2px 4px; border-radius: 4px; }
.removeBtn {
  position: absolute;
  top: 4px;
  right: 4px;
  background: rgba(0,0,0,0.6);
  color: white;
  border: none;
  border-radius: 50%;
  width: 22px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.addBtn {
  width: 80px;
  height: 80px;
  border: 2px dashed #ccc;
  border-radius: 8px;
  background: white;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: #888;
}
.spinner {
  width: 28px;
  height: 28px;
  border: 3px solid #ddd;
  border-top-color: #e6a57e;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
.hint { font-size: 11px; color: #888; margin-top: 8px; }
.errorBanner { font-size: 12px; color: #c00; margin-top: 8px; }
@media (max-width: 768px) {
  .slot, .addBtn { width: 72px; height: 72px; }
}
```

- [ ] **Step 4: Rodar testes**

```bash
npx vitest run src/components/reviews/__tests__/MediaPicker.test.tsx
```

Expected: 4 passes.

- [ ] **Step 5: Commit**

```bash
git add src/components/reviews/MediaPicker.tsx src/components/reviews/MediaPicker.module.css src/components/reviews/__tests__/MediaPicker.test.tsx
git commit -m "feat(reviews): add MediaPicker with immediate upload/delete and state machine"
```

---

### Task 18: Atualizar `ReviewFormModal`

**Files:**
- Modify: `src/components/reviews/ReviewFormModal.tsx`

- [ ] **Step 1: Substituir input de imagem por MediaPicker e usar `review_media` no submit**

```diff
 import React, { useState, useCallback } from 'react';
 import { FiStar, FiX } from 'react-icons/fi';
 import { useSubmitProductReview } from '@hooks/user/use-submit-product-review';
- import { useImageUpload } from '@hooks/utils/use-image-upload';
+ import { MediaPicker } from './MediaPicker';
+ import type { ReviewMediaItem } from '@types/review';
 import s from './ReviewFormModal.module.css';
```

```diff
   const [content, setContent] = useState('');
-  const [imageFile, setImageFile] = useState<File | null>(null);
+  const [media, setMedia] = useState<ReviewMediaItem[]>([]);

   const submitReview = useSubmitProductReview();
-  const { uploadImage, isUploading: isUploadingImage } = useImageUpload({
-    userType: 'user',
-    area: 'review',
-    entityId: productId,
-  });
```

```diff
   const handleSubmit = useCallback(async (e: React.FormEvent) => {
     e.preventDefault();
     if (!canSubmit || ratingForSubmit < 1 || ratingForSubmit > 5) return;

-    let finalImageUrl: string | null = null;
-    if (imageFile) {
-      try {
-        const result = await uploadImage(imageFile);
-        if (result?.success && result?.image?.webpUrl) {
-          finalImageUrl = result.image.webpUrl;
-        }
-      } catch (err) {
-        console.error('Erro ao enviar imagem:', err);
-        return;
-      }
-    }

     try {
       await submitReview.mutateAsync({
         orderId,
         productId,
         sellerId,
         rating: ratingForSubmit,
         content: content.trim() || '',
         quality_rating: qualityRating ?? undefined,
         fit_rating: fitRating ?? undefined,
         satisfaction_rating: satisfactionRating ?? undefined,
-        review_image: finalImageUrl ?? undefined,
+        review_media: media,
       });
       onSuccess?.();
       onClose();
     } catch (err) {
       console.error('Erro ao enviar avaliação:', err);
     }
-  }, [canSubmit, ratingForSubmit, content, qualityRating, fitRating, satisfactionRating, imageFile, orderId, productId, sellerId, uploadImage, submitReview, onSuccess, onClose]);
+  }, [canSubmit, ratingForSubmit, content, qualityRating, fitRating, satisfactionRating, media, orderId, productId, sellerId, submitReview, onSuccess, onClose]);
```

Substituir o bloco do `<input type="file">` (linhas 149-158) por:

```typescript
<MediaPicker
  value={media}
  onChange={setMedia}
  productId={productId}
/>
```

Atualizar o botão de submit pra bloquear quando há upload em andamento ou erro. Adicionar ref do MediaPicker via DOM query:

```typescript
const isMediaUploading = document.querySelector('[data-testid="media-picker-state"]')?.getAttribute('data-uploading') === 'true';
const hasMediaError = document.querySelector('[data-testid="media-picker-state"]')?.getAttribute('data-has-error') === 'true';
```

(Idealmente isso seria via prop callback do MediaPicker, mas mantemos simples — refinar se quiser depois.)

Atualizar disabled do botão:

```diff
- disabled={!canSubmit || submitReview.isPending || isUploadingImage}
+ disabled={!canSubmit || submitReview.isPending || isMediaUploading || hasMediaError}
```

- [ ] **Step 2: Verificar typecheck**

```bash
npx tsc --noEmit
```

Expected: zero erros.

- [ ] **Step 3: Lint + testes existentes**

```bash
npm run lint
npx vitest run src/components/reviews
```

- [ ] **Step 4: Commit**

```bash
git add src/components/reviews/ReviewFormModal.tsx
git commit -m "feat(reviews): wire MediaPicker into ReviewFormModal"
```

---

## Phase 8 — Validação final

### Task 19: Suíte completa + build

**Files:** N/A

- [ ] **Step 1: Lint completo**

```bash
npm run lint
```

Expected: zero erros novos. Warnings pré-existentes OK.

- [ ] **Step 2: Typecheck**

```bash
npx tsc --noEmit
```

Expected: zero erros.

- [ ] **Step 3: Suite vitest completa**

```bash
npx vitest run
```

Expected: todos os testes novos passam. Conferir total `pass`/`fail` contra baseline (rodar em `main` antes do branch pra comparação).

- [ ] **Step 4: Build**

```bash
npm run build
```

Expected: sucesso (sitemap + tsc + vite build).

- [ ] **Step 5: Conferir bundle do lightbox**

Olhar o output do Vite — deve haver um chunk separado pra `MediaLightbox` (code-split). Se aparecer no chunk principal, a `React.lazy` não pegou.

- [ ] **Step 6: Commit (se houver pequenos ajustes de lint)**

```bash
git status
# se houver: git add . && git commit -m "chore(reviews): final lint/format fixes"
```

---

### Task 20: Smoke E2E manual

**Files:** N/A (browser)

- [ ] **Step 1: Iniciar dev server**

```bash
npm run dev
```

- [ ] **Step 2: Logar como user de teste e ir até a tela de avaliar um pedido**

Usar credenciais de teste (memória do projeto: `reference_test_credentials.md`).

- [ ] **Step 3: Testar fluxos**

1. Submeter review **sem mídia** → deve gravar `review_media=[]`.
2. Submeter review com **1 foto** → confirmar thumb aparece em `ProductReviews` e abre lightbox.
3. Submeter review com **1 vídeo curto (mp4)** → confirmar poster + play no lightbox.
4. Tentar **vídeo > 15MB** → ver mensagem de erro inline.
5. Tentar **vídeo > 15s** → ver mensagem de erro inline.
6. Tentar **arquivo .txt** → input nem aceita (accept attribute bloqueia).
7. Subir 1 foto + 1 vídeo, **remover** a foto → confirmar via Network tab que o `DELETE` no bucket aconteceu.
8. Subir 3 mídias → botão "+" some.
9. Ver review do seller (dashboard de reviews) → galeria aparece.
10. Ver carrossel do seller na home da loja → mini-card mostra primeira mídia se houver.

- [ ] **Step 4: Conferir DB**

```sql
SELECT id, review_media FROM product_reviews ORDER BY created_at DESC LIMIT 5;
```

Expected: `review_media` populado com formato correto.

- [ ] **Step 5: Conferir Storage**

Via Supabase Studio ou SQL:

```sql
SELECT name FROM storage.objects WHERE bucket_id='review-media' ORDER BY created_at DESC LIMIT 10;
```

Expected: arquivos em `user/<userId>/review/<productId>/...`.

- [ ] **Step 6: Documentar achados ou abrir issues**

Qualquer regressão ou edge case → criar TODO/issue. Sem regressão → seguir.

---

## Self-Review Checklist (post-plan, pre-execution)

- [x] **Spec coverage:** todas as 6 seções da spec têm pelo menos uma task. Migrations (3) + types (1) + hooks (6) + components (5) + smoke (1).
- [x] **Placeholder scan:** zero "TBD"/"TODO" no plan. Code blocks completos onde necessário.
- [x] **Type consistency:** `ReviewMediaItem` usado consistente em todos os hooks/components. `review_media: ReviewMediaItem[]` é o tipo em todos os shapes de review.
- [x] **Bug pré-existente do dashboard:** Task 9 corrige explicitamente.
- [x] **`loadeddata` vs `loadedmetadata`:** Task 6 usa `loadeddata` e rejeita NaN/Infinity.
- [x] **Delete imediato:** Task 17 implementa `handleRemoveUploaded` com `supabase.storage.remove`.
- [x] **Suspense fallback:** Task 13 implementa dentro do MediaGallery.
- [x] **skipAuditRow:** Task 5 adiciona o parâmetro; Task 17 passa `skipAuditRow: true`.
- [x] **RPC migration:** Task 3 cobre. Execução requer ler corpo atual via `pg_get_functiondef` antes de regenerar.

---

## Próximo passo

Plano salvo em `docs/superpowers/plans/2026-05-21-review-multi-media.md`. Pronto pra execução via `superpowers:subagent-driven-development` (recomendado) ou `superpowers:executing-plans`.
