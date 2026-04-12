# Verificação: por que a loja Core Co aparece oculta

**Data:** 26/02/2026  
**Consulta:** Via MCP Supabase (execute_sql, list_tables, pg_policies).

---

## 1. Dados da loja no banco (seller_profiles)

| Campo | Valor |
|-------|--------|
| **id** | `0b5567c0-94fa-4127-91f2-ecb81c5899c2` |
| **brand_name** | Core Co |
| **is_active** | **true** |
| **is_accepting_orders** | **true** |
| **is_verified** | false |
| **profile_image** | URL presente |
| **cover_image** | URL presente |
| **total_orders** | 0 |
| **completed_orders** | 0 |
| **created_at** | 2026-01-23 |

Conclusão: **no banco a loja não está marcada como oculta**. `is_active` e `is_accepting_orders` estão `true`, que são exatamente os filtros usados no app para exibir a loja.

---

## 2. Produtos da loja

Existe pelo menos 1 produto ativo e em estoque:

- **id:** `54ad0fcb-a043-423b-aa24-34dcde257f65`
- **name:** Camisa Branca
- **status:** ACTIVE
- **is_in_stock:** true

Ou seja, a loja entra nos critérios de “loja com produtos ativos” usados na homepage e em Explorar Lojas.

---

## 3. RLS (Row Level Security)

- **seller_profiles:** há a policy `select_public_seller_profiles` com condição `is_active = true`. Como Core Co tem `is_active = true`, a linha é visível para leitura pública.
- **products:** policies permitem ver produtos com `status = 'ACTIVE'`. O produto da Core Co é ACTIVE, então também é visível.

Nada nas policies impede que a loja Core Co seja exibida.

---

## 4. Por que a loja pode “parecer” oculta

### 4.1 URL da loja: só por **ID (UUID)**, não por nome/slug

No projeto, a rota da loja é:

- **Rota:** `/store/:id`
- **Uso do `id`:** é o **UUID** de `seller_profiles.id`, não um slug como “core.co”.

Ou seja:

- URL correta da Core Co:  
  **`/store/0b5567c0-94fa-4127-91f2-ecb81c5899c2`**
- Se alguém acessar algo como **`/store/core.co`** (ou “core co”, etc.), o `id` na URL será a string `"core.co"`. Não existe nenhuma loja com `id = 'core.co'` (ids são UUIDs), então a query em `usePublicStore(id)` não acha nenhuma linha → a página mostra **“Loja não encontrada” / “Esta loja não está disponível no momento.”** → a loja parece “oculta”.

Resumo: **a loja Core Co não está oculta no banco; ela pode parecer oculta quando se usa uma URL por nome/slug (ex.: “core.co”) em vez do UUID.**

### 4.2 Onde a loja aparece no site

- **Página da loja:** acessando `/store/0b5567c0-94fa-4127-91f2-ecb81c5899c2` → a loja deve carregar normalmente (desde que `is_active` e `is_accepting_orders` continuem true).
- **Homepage / Explorar Lojas:** as listas usam `getSellerIdsWithActiveProducts()` e filtram por `is_active = true` e `is_accepting_orders = true`. Core Co atende a isso e tem produto ativo em estoque, então **pode** aparecer nessas listas (sujeito a ordenação e limite, ex.: primeiras 20 lojas).

---

## 5. Recomendações

1. **Acesso direto:** usar sempre o link com UUID:  
   `https://www.modifybr.com.br/store/0b5567c0-94fa-4127-91f2-ecb81c5899c2` (ou o domínio correto do app).
2. **Se quiser URL “core.co”:** seria preciso implementar um **slug** em `seller_profiles` (ex.: coluna `slug`, valor `core-co` ou `core.co`) e alterar a rota/query para resolver loja por slug quando o parâmetro não for um UUID (e manter fallback por id).
3. **Se a loja não aparecer na listagem de lojas:** verificar ordenação e limite (ex.: `limit` 20/50) e se há muitas lojas mais recentes ou com mais vendas/avaliações; isso pode deixar a Core Co fora da primeira página sem ser “oculta” no banco.

---

## 6. Resumo em uma frase

**A loja Core Co não está oculta no Supabase:** `is_active` e `is_accepting_orders` estão true e ela tem produto ativo. Ela pode parecer oculta se o acesso for por uma URL com “core.co” (slug) em vez do UUID; a aplicação hoje só resolve loja por **id (UUID)**.
