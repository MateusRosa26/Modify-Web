# Lista de Vendedores Ativos

**Data da consulta:** 27 de Janeiro de 2026  
**Última atualização:** 27 de Janeiro de 2026  
**Total de vendedores ativos:** 3

---

## Vendedores Ativos

### 1. Modify Brasil LTDA
- **ID:** `006c918b-31c2-4fe4-9a43-f605cbe8a6b8`
- **Bio:** Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.
- **Imagem de perfil:** [Ver imagem](https://ubbihsxoyvkprmtaqile.supabase.co/storage/v1/object/public/seller-profiles/06608728-c005-42cc-855d-77795d77f2b9/profile_image_1769293274541.PNG)
- **Avaliação média:** 5.00 ⭐
- **Total de avaliações:** 1
- **Verificado:** Não
- **Status:** Ativo
- **Criado em:** 05/08/2025 22:14:57
- **Atualizado em:** 24/01/2026 22:22:50

---

### 2. Tarpe
- **ID:** `128091f9-bce7-41ba-9c80-4a88ce72194b`
- **Bio:** Moda Streetwear
- **Imagem de perfil:** [Ver imagem](https://ubbihsxoyvkprmtaqile.supabase.co/storage/v1/object/public/seller-profiles/275514f3-0521-45c2-82c2-93739a7b4ecc/profile_image_1769129997915.png)
- **Avaliação média:** 0.00
- **Total de avaliações:** 0
- **Verificado:** Não
- **Status:** Ativo
- **Criado em:** 30/11/2025 23:23:49
- **Atualizado em:** 23/01/2026 01:00:38

---

### 3. YAN JANSEN PADILHA LABORNE
- **ID:** `0b5567c0-94fa-4127-91f2-ecb81c5899c2`
- **Bio:** Perfil criado automaticamente
- **Imagem de perfil:** [Ver imagem](https://ubbihsxoyvkprmtaqile.supabase.co/storage/v1/object/public/seller-profiles/736f0b04-7304-4bbd-80ec-6661be20d05d/profile_image_1769442162318.png)
- **Avaliação média:** 0.00
- **Total de avaliações:** 0
- **Verificado:** Não
- **Status:** Ativo
- **Criado em:** 23/01/2026 00:37:51
- **Atualizado em:** 26/01/2026 15:42:42

---

## Resumo Estatístico

- **Total de vendedores ativos:** 3
- **Vendedores com imagem de perfil:** 3 (100%)
- **Vendedores verificados:** 0 (0%)
- **Vendedores com avaliações:** 1 (33.3%)
- **Vendedor com melhor avaliação:** Modify Brasil LTDA (5.00 ⭐)

---

## Observações

- Todos os vendedores estão com `is_active = true`
- Apenas 1 vendedor foi criado automaticamente (YAN JANSEN PADILHA LABORNE)
- Apenas 1 vendedor possui avaliações registradas
- Nenhum vendedor está verificado no momento

---

## Vendedores Removidos

Os seguintes vendedores foram removidos do sistema em 27/01/2026:
- ❌ **Joyce Gonçalves** (ID: `06717fa0-325e-4850-9361-76d51ab84554`)
- ❌ **Salsa company** (ID: `9c1adae2-2900-46a7-acc6-b86ee5a7bd3b`)
- ❌ **Temporário Usuário** (ID: `d343243c-324a-41ab-b9db-e9db8d759765`)
- ❌ **modify** (ID: `59971f10-e8ba-4750-a94f-a0eec17d0bf1`)

**Dados deletados:**
- ✅ Perfis de vendedor (`seller_profiles`)
- ✅ Produtos relacionados (se houvesse)
- ✅ Pedidos relacionados (1 pedido deletado do "Temporário Usuário")
- ✅ Seções de loja (se houvesse)
- ✅ Endereços do vendedor (se houvesse)
- ✅ Credenciais de pagamento (se houvesse)
- ✅ Cores customizadas (se houvesse)

---

**Query SQL utilizada:**
```sql
SELECT 
  id, 
  brand_name, 
  bio, 
  profile_image, 
  average_rating, 
  total_reviews, 
  is_verified, 
  is_active, 
  created_at, 
  updated_at 
FROM seller_profiles 
WHERE is_active = true 
ORDER BY brand_name ASC;
```
