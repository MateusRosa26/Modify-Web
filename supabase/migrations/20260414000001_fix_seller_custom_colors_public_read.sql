-- Fix: seller_custom_colors deve ser legível publicamente
-- Causa: RLS bloqueava usuários anônimos/compradores de ler cores customizadas de vendedores,
--        fazendo UUIDs de cor não resolverem nos hooks públicos (homepage, explore, loja).
--        Resultado: todas as cores customizadas apareciam como "Amarelo" (fallback hardcodado no código).
-- Solução: adicionar política SELECT pública para anon + authenticated.
--          Cores customizadas são metadata visual não-sensível (nome + hex) necessária para exibição de produtos.

-- Remover possíveis políticas antigas restritivas de SELECT
DROP POLICY IF EXISTS "seller_custom_colors_select" ON public.seller_custom_colors;
DROP POLICY IF EXISTS "seller_custom_colors_read_own" ON public.seller_custom_colors;
DROP POLICY IF EXISTS "Enable read access for all users" ON public.seller_custom_colors;

-- Permitir leitura pública de cores ativas (anon + authenticated)
CREATE POLICY "seller_custom_colors_public_read"
  ON public.seller_custom_colors FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

-- Vendedor pode inserir suas próprias cores
DROP POLICY IF EXISTS "seller_custom_colors_insert" ON public.seller_custom_colors;
CREATE POLICY "seller_custom_colors_insert_own"
  ON public.seller_custom_colors FOR INSERT
  TO authenticated
  WITH CHECK (
    seller_id = (SELECT id FROM public.seller_profiles WHERE user_id = (SELECT auth.uid()) LIMIT 1)
  );

-- Vendedor pode atualizar suas próprias cores
DROP POLICY IF EXISTS "seller_custom_colors_update" ON public.seller_custom_colors;
CREATE POLICY "seller_custom_colors_update_own"
  ON public.seller_custom_colors FOR UPDATE
  TO authenticated
  USING (
    seller_id = (SELECT id FROM public.seller_profiles WHERE user_id = (SELECT auth.uid()) LIMIT 1)
  );

-- Vendedor pode deletar suas próprias cores
DROP POLICY IF EXISTS "seller_custom_colors_delete" ON public.seller_custom_colors;
CREATE POLICY "seller_custom_colors_delete_own"
  ON public.seller_custom_colors FOR DELETE
  TO authenticated
  USING (
    seller_id = (SELECT id FROM public.seller_profiles WHERE user_id = (SELECT auth.uid()) LIMIT 1)
  );

-- Força reload do schema cache
NOTIFY pgrst, 'reload schema';
