# Rollback – Cotação múltiplos produtos (me-shipping-quote)

Se a alteração da cotação (suporte a múltiplos produtos/quantidades) causar erro em produção ou em testes, use um dos métodos abaixo.

---

## Opção 1: Reverter com Git (recomendado)

No repositório, na pasta do projeto:

```bash
# Ver o último commit que alterou a função (se já tiver commitado)
git log --oneline -5 supabase/functions/me-shipping-quote/index.ts

# Reverter apenas o arquivo ao estado do último commit (antes das alterações)
git checkout HEAD -- supabase/functions/me-shipping-quote/index.ts
```

Se as alterações já foram commitadas e você quer desfazer o commit:

```bash
git revert --no-commit <hash-do-commit>
git checkout HEAD -- supabase/functions/me-shipping-quote/index.ts
git restore --staged supabase/functions/me-shipping-quote/index.ts
```

Depois, faça o deploy novamente da Edge Function no Supabase (Dashboard ou CLI).

---

## Opção 2: Deploy da versão anterior

Se você tiver um branch ou tag da versão anterior:

```bash
git show <branch-ou-tag>:supabase/functions/me-shipping-quote/index.ts > supabase/functions/me-shipping-quote/index.ts
```

Em seguida, faça o deploy da função.

---

## O que a alteração fez (resumo)

- Passa a usar o array `items` do body (`product_id` + `quantity`) para montar o payload do Melhor Envio.
- Quando `items` não vem, usa a contagem de `product_ids` (comportamento compatível com o anterior).
- A validação “todos os produtos encontrados” usa IDs únicos (permite `product_ids` com repetições).

- Uso de **Cotação por Produtos** com `quantity` por produto (não `packages`); validação por IDs únicos e body com `items` ou fallback por `product_ids`.

Rollback = desfazer e voltar a enviar um item por produto com `quantity: 1` fixo.
