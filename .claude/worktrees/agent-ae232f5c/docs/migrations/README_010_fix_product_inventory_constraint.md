# Migration 010: Correção da Constraint Única de product_inventory

## Problema

A constraint única da tabela `product_inventory` não inclui o campo `size_name`, o que impede que vendedores cadastrem múltiplos tamanhos (M, G, XG) da mesma cor para o mesmo produto.

**Erro atual:**
```
duplicate key value violates unique constraint 
'product_inventory_product_id_size_table_id_standard_color_i_key'
```

## Solução

Esta migration:
1. Remove a constraint antiga que não inclui `size_name`
2. Cria novas constraints que incluem `size_name`, permitindo múltiplos tamanhos da mesma cor

## Como Aplicar

### Opção 1: Via Supabase Dashboard (Recomendado)

1. Acesse o Supabase Dashboard
2. Vá em **SQL Editor**
3. Copie e cole o conteúdo do arquivo `010_fix_product_inventory_unique_constraint.sql`
4. Execute a query

### Opção 2: Via Supabase CLI

```bash
supabase db push
```

Ou execute diretamente:

```bash
psql -h [seu-host] -U [seu-usuario] -d [seu-banco] -f docs/migrations/010_fix_product_inventory_unique_constraint.sql
```

### Opção 3: Via Código (se tiver acesso direto ao banco)

Execute o SQL diretamente no seu cliente PostgreSQL.

## Verificação

Após aplicar a migration, você pode verificar se as constraints foram criadas:

```sql
SELECT indexname, indexdef 
FROM pg_indexes 
WHERE tablename = 'product_inventory' 
  AND indexname LIKE '%size_name%';
```

Deve retornar 4 índices únicos.

## Rollback

Se precisar reverter a migration, execute:

```sql
-- Via Supabase Dashboard ou cliente PostgreSQL
-- Copie e execute o conteúdo de 010_rollback_fix_product_inventory_unique_constraint.sql
```

## Impacto

✅ **Após aplicar esta migration:**
- Vendedores poderão cadastrar múltiplos tamanhos (M, G, XG) da mesma cor
- O sistema funcionará corretamente para todos os casos de uso
- Não haverá mais erros de constraint única ao adicionar estoque

⚠️ **Importante:**
- Esta migration é segura e não afeta dados existentes
- Apenas altera as constraints (regras) do banco de dados
- Não há risco de perda de dados

## Suporte

Se encontrar algum problema ao aplicar a migration, verifique:
1. Se você tem permissões para alterar constraints no banco
2. Se a constraint antiga existe (a migration tenta removê-la automaticamente)
3. Os logs de erro do PostgreSQL para mais detalhes
