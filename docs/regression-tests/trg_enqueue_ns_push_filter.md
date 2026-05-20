# Regression — `trg_enqueue_ns_push` deve filtrar por coluna `quantity`

**Por que importa:** O trigger `trg_enqueue_ns_push` em `product_inventory` é o que enfileira jobs de sincronização de estoque com a Nuvemshop. Ele foi configurado como `AFTER UPDATE OF quantity` para que UPDATEs em outras colunas (ex: `sku`, `is_active`, `updated_at`) **não** disparem push spurioso pra NS.

Se essa filtragem for removida (alguém alterar para `AFTER UPDATE` sem cláusula `OF`), todas as features de edição de SKU (inline edit na tela de estoque, backfill, eventualmente cadastro manual) passariam a enfileirar jobs NS desnecessariamente. Em volume, isso vira inflar de fila + chamadas excessivas à API NS + potencial rate-limit.

**Quando rodar:** antes de qualquer deploy que mexa em triggers de `product_inventory` ou nas funções da integração Nuvemshop.

## Query

```sql
SELECT
  t.tgname,
  CASE
    WHEN t.tgattr IS NULL
      OR coalesce(array_length(t.tgattr::int[], 1), 0) = 0
      THEN 'NO_COLUMN_FILTER (DANGER — loop risk)'
    ELSE 'FILTERED'
  END AS column_filter_status,
  pg_get_triggerdef(t.oid) AS definition
FROM pg_trigger t
WHERE t.tgrelid = 'product_inventory'::regclass
  AND t.tgname = 'trg_enqueue_ns_push';
```

## Esperado

- `column_filter_status = FILTERED`
- `definition` contém literalmente `UPDATE OF quantity`

## Em caso de falha

`column_filter_status = NO_COLUMN_FILTER` → **NÃO DEPLOYAR**. Restaurar o trigger ao estado filtrado antes de prosseguir:

```sql
DROP TRIGGER IF EXISTS trg_enqueue_ns_push ON product_inventory;

CREATE TRIGGER trg_enqueue_ns_push
  AFTER UPDATE OF quantity
  ON product_inventory
  FOR EACH ROW
  WHEN (OLD.quantity IS DISTINCT FROM NEW.quantity)
  EXECUTE FUNCTION enqueue_ns_push();
```

(Verificar nome real da função em `supabase/migrations/20260503000016_enqueue_ns_push_trigger.sql` antes de aplicar — pode variar.)

## Auditoria que originou esta verificação

Feature `feat/nuvemshop-variant-sku` (2026-05-19) — auditoria de loops A-F. Loop A passou por causa exatamente desse filtro. Spec: `docs/superpowers/specs/2026-05-19-nuvemshop-variant-sku-design.md`.
