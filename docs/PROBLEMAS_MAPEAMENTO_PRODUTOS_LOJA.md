# Problemas Identificados no Mapeamento de Produtos da Loja

## 🔍 Análise Realizada via MCP Supabase

Data: 2025-01-27

---

## ❌ PROBLEMA CRÍTICO #1: Todas as Seções Estão Inativas

### Situação Atual:
- **Todas as 5 seções** do seller `006c918b-31c2-4fe4-9a43-f605cbe8a6b8` (Modify Upcycle Studio) estão com `is_active = false`
- Isso significa que **NENHUMA seção será exibida na loja pública**, mesmo que existam produtos ativos

### Seções Encontradas:
1. "Camisetas e Tops" (AUTO) - `is_active: false`
2. "Blusas e Camisas" (AUTO) - `is_active: false`
3. "Casacos e Jaquetas" (AUTO) - `is_active: false`
4. "Vestidos" (AUTO) - `is_active: false`
5. "Ate 99" (MANUAL) - `is_active: false`

### Impacto:
- A página da loja pública (`/store/:id`) não exibirá nenhum produto
- Usuários verão uma loja vazia mesmo com 6 produtos ativos

### Solução:
Ativar as seções que devem ser exibidas na loja pública.

---

## ⚠️ PROBLEMA #2: Produtos Inativos na Tabela de Relacionamento

### Situação:
- Existe um produto com status `DISCONTINUED` na tabela `seller_store_section_products`:
  - Seção: "Casacos e Jaquetas"
  - Produto: "Jaqueta Denim Vintage" (ID: `58bc2540-e289-416e-b330-1ade6678fd09`)
  - Status: `DISCONTINUED`

### Impacto:
- Produtos descontinuados podem aparecer nas seções se não houver filtro adequado
- O hook `usePublicSectionProducts` já filtra por `status = 'ACTIVE'`, mas é bom limpar dados órfãos

### Solução:
Remover produtos inativos da tabela de relacionamento ou garantir que o filtro sempre seja aplicado.

---

## ⚠️ PROBLEMA #3: Inconsistência em Seções AUTO

### Situação:
Para seções do tipo `AUTO`, há inconsistência entre:
- Produtos na categoria (busca automática)
- Produtos na tabela `seller_store_section_products` (ordenação manual)

**Exemplos:**
- **"Casacos e Jaquetas"**: 
  - 1 produto na categoria
  - 2 produtos na tabela (1 ativo + 1 descontinuado)
  
- **"Vestidos"**: 
  - 2 produtos na categoria
  - 3 produtos na tabela (todos ativos)

### Comportamento Esperado:
Segundo o código em `use-section-products.ts`:
- Se houver produtos na tabela `seller_store_section_products`, **SEMPRE usar eles** (prioridade)
- Se não houver produtos na tabela E for seção AUTO, buscar pela categoria

### Impacto:
- Pode haver duplicação ou produtos faltando
- A lógica atual está correta, mas pode confundir vendedores

### Solução:
Documentar melhor o comportamento ou criar uma função de sincronização.

---

## ✅ PRODUTOS ATIVOS ENCONTRADOS

O seller tem **6 produtos ativos**:

1. "Camisa longa algodao" - Categoria: Camisetas e Tops
2. "Vestido Floral Verão" - Categoria: Vestidos
3. "Camiseta Básica Algodão" - Categoria: Camisetas e Tops
4. "Jaqueta Custom Denim" - Categoria: Casacos e Jaquetas
5. "Blusa Vintage Anos 90" - Categoria: Blusas e Camisas
6. "Vestido Upcycling Floral" - Categoria: Vestidos

---

## 🔧 SOLUÇÕES RECOMENDADAS

### 1. Ativar Seções (URGENTE)
```sql
-- Ativar todas as seções do seller
UPDATE seller_store_sections
SET is_active = true
WHERE seller_id = '006c918b-31c2-4fe4-9a43-f605cbe8a6b8'
  AND is_active = false;
```

### 2. Limpar Produtos Inativos da Tabela de Relacionamento
```sql
-- Remover produtos inativos ou descontinuados
DELETE FROM seller_store_section_products
WHERE product_id IN (
  SELECT id FROM products 
  WHERE status != 'ACTIVE'
);
```

### 3. Verificar e Corrigir Inconsistências
```sql
-- Verificar seções AUTO com produtos na tabela mas não na categoria
SELECT 
  s.id,
  s.name,
  s.section_type,
  COUNT(DISTINCT sp.product_id) as products_in_table,
  COUNT(DISTINCT p.id) FILTER (WHERE p.status = 'ACTIVE') as active_products_in_category
FROM seller_store_sections s
LEFT JOIN seller_store_section_products sp ON s.id = sp.section_id
LEFT JOIN product_categories pc ON pc.name = s.name
LEFT JOIN products p ON p.category_id = pc.id 
  AND p.seller_id = s.seller_id 
  AND p.status = 'ACTIVE'
WHERE s.section_type = 'AUTO'
GROUP BY s.id, s.name, s.section_type;
```

---

## 📋 CHECKLIST DE CORREÇÃO

- [ ] Ativar seções que devem ser exibidas (`is_active = true`)
- [ ] Limpar produtos inativos da tabela de relacionamento
- [ ] Verificar se todas as seções AUTO estão sincronizadas
- [ ] Testar a página da loja pública após correções
- [ ] Documentar comportamento de seções AUTO vs MANUAL

---

## 🎯 PRÓXIMOS PASSOS

1. **Imediato**: Ativar as seções para que produtos apareçam na loja
2. **Curto Prazo**: Criar função de limpeza automática de produtos inativos
3. **Médio Prazo**: Melhorar UI para vendedor entender diferença entre AUTO e MANUAL
4. **Longo Prazo**: Criar sincronização automática para seções AUTO

---

**Status**: Problemas identificados e soluções propostas
**Prioridade**: ALTA - Bloqueia exibição de produtos na loja pública

