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

- **Cotação por Volumes** (doc: parâmetro `volumes`; OpenAPI: `heigth`, `lenght`, `insurance_value`). Um volume por unidade (2 produtos = 2 volumes). Se a API retornar 400 por falta de `products`, reenvio com `products` + `volumes`.
- **Resposta**: preço total = soma dos `custom_price`/`price` de cada item em `service.packages[]` (doc: "somar price de todos os pacotes").

Rollback = voltar a enviar só `products` e usar `service.price` direto (sem somar pacotes).
