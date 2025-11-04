# Plano de Implementação: Tabelas de Tamanho Customizadas no Wizard

## 🎯 Objetivo
Permitir que vendedores criem tabelas customizadas durante o wizard e que essas tabelas sejam salvas e exibidas corretamente.

## 📋 Problemas Identificados (SIMPLES)

1. **SizeStep**: Não passa `sellerId` para `useProductSizeTables` (linha 24)
2. **SizeStep**: Não identifica tipo da tabela ao selecionar (linha 51-59)
3. **PreviewStep**: Não mapeia `selectedSizeTable` → `productData.sizeTableId/subcategorySizeTableId` (linha 171)
4. **PreviewStep**: `inventoryItems` não recebe `sizeTableId`/`subcategorySizeTableId` (linha 227)
5. **product-creation.ts**: `InventoryItem` não tem `sizeTableId`/`subcategorySizeTableId` (linha 78)
6. **product-creation.ts**: Sempre salva `null` em `size_table_id` e `subcategory_size_table_id` (linha 446-447)
7. **wizard.ts**: Falta `selectedSizeTableType` no `WizardData` (linha 25)
8. **useProductSizeTables**: Filtra no JavaScript (linhas 87-94) - otimização opcional
9. **Sem UI**: Não há botão/modal para criar tabelas

## 📝 Plano de Implementação (SIMPLIFICADO)

### **PASSO 1: Otimizar Query SQL (OPCIONAL - Otimização)**
**Arquivo**: `src/hooks/size-tables/useProductSizeTables.ts`

**Mudança simples**: Adicionar filtro SQL quando `sellerId` fornecido
```typescript
// Linha 40-46: Adicionar após .eq('is_active', true)
if (sellerId) {
  query = query.or(`created_by.is.null,created_by.eq.${sellerId}`);
}

// Linha 53-59: Mesma coisa
// Linha 87-94: REMOVER filtro JavaScript (não é mais necessário)
```

---

### **PASSO 2: Atualizar SizeStep**
**Arquivo**: `src/pages/ProductWizard/steps/SizeStep.tsx`

**Mudanças simples**:
1. **Linha 21-24**: Passar `data.sellerId`
   ```typescript
   const { data: sizeTablesData, isLoading: loadingTables, error } = useProductSizeTables(
     data.subcategoryId,
     data.categoryId,
     data.gender,
     data.sellerId  // ← ADICIONAR
   );
   ```

2. **Linha 51-59**: Identificar tipo ao selecionar tabela
   ```typescript
   const handleTableChange = (tableId: string) => {
     const isSubcategory = sizeTablesData?.subcategoryTables.some(t => t.id === tableId);
     const tableType = isSubcategory ? 'subcategory' : 'category';
     setSelectedTable(tableId);
     setSelectedSizes([]);
     
     onUpdate({
       selectedSizeTable: tableId,
       selectedSizeTableType: tableType,  // ← ADICIONAR
       selectedSizes: []
     });
   };
   ```

3. **Adicionar botão "Criar Nova Tabela"** (antes da linha 134)
   ```typescript
   {data.sellerId && (
     <button className="btn-primary" onClick={() => setShowCreateModal(true)}>
       + Criar Nova Tabela
     </button>
   )}
   
   const [showCreateModal, setShowCreateModal] = useState(false);
   ```

4. **Adicionar modal** (importar e renderizar)
   ```typescript
   {showCreateModal && (
     <CreateSizeTableModal
       isOpen={showCreateModal}
       onClose={() => setShowCreateModal(false)}
       onTableCreated={(tableId, tableType) => {
         setShowCreateModal(false);
         handleTableChange(tableId); // Já atualiza tudo
       }}
       sellerId={data.sellerId!}
       categoryId={data.categoryId!}
       subcategoryId={data.subcategoryId}
       gender={data.gender!}
     />
   )}
   ```

---

### **PASSO 3: Criar Modal**
**Novo Arquivo**: `src/components/product-wizard/CreateSizeTableModal.tsx`

**Interface simples**:
```typescript
interface Props {
  isOpen: boolean;
  onClose: () => void;
  onTableCreated: (tableId: string, tableType: 'category' | 'subcategory') => void;
  sellerId: string;
  categoryId: string;
  subcategoryId: string | null;
  gender: 'FEMININO' | 'MASCULINO' | 'UNISEX';
}
```

**Funcionalidades básicas**:
- Form: nome (obrigatório), descrição (opcional)
- Lista de tamanhos: adicionar/remover
- Cada tamanho: `size` (texto) e `measurements` (texto) - usar interface `SizeData` de `src/lib/size-tables.ts`
- Validação: nome mínimo 3 caracteres, pelo menos 1 tamanho
- Botões: Cancelar, Salvar
- Após salvar: 
  - Chamar `createCategorySizeTable` ou `createSubcategorySizeTable` de `src/lib/size-tables.ts`
  - Passar `created_by: sellerId` no objeto de dados
  - Decidir tipo: se `subcategoryId` existe → subcategoria, senão → categoria
- Após sucesso: 
  - Invalidar cache: `queryClient.invalidateQueries({ queryKey: ['product-size-tables', ...] })`
  - Chamar `onTableCreated(tableId, tableType)` com o tipo correto

---

### **PASSO 4: Atualizar Tipos**
**Arquivo**: `src/types/wizard.ts`

**Linha 25**: Adicionar campo
```typescript
selectedSizeTable?: string;
selectedSizeTableType?: 'category' | 'subcategory';  // ← ADICIONAR
selectedSizes: string[];
```

---

### **PASSO 5: Corrigir PreviewStep**
**Arquivo**: `src/pages/ProductWizard/steps/PreviewStep.tsx`

**Linha 171-193**: Adicionar campos no `productData`
```typescript
const productData = {
  // ... campos existentes
  sizeTableId: data.selectedSizeTableType === 'category' ? data.selectedSizeTable : undefined,
  subcategorySizeTableId: data.selectedSizeTableType === 'subcategory' ? data.selectedSizeTable : undefined,
  // ...
};
```

**Linha 227-251**: Adicionar campos no `inventoryItems`
```typescript
const inventoryItems = data.stockEntries?.map(entry => ({
  // ... campos existentes
  sizeTableId: productData.sizeTableId,
  subcategorySizeTableId: productData.subcategorySizeTableId,
  // ...
})) || [];
```

---

### **PASSO 6: Corrigir product_inventory**
**Arquivo**: `src/hooks/product/product-creation.ts`

**Linha 78-86**: Adicionar campos na interface
```typescript
interface InventoryItem {
  // ... campos existentes
  sizeTableId?: string;
  subcategorySizeTableId?: string;
}
```

**Linha 444-458**: Mapear corretamente
```typescript
const inventoryData = inventoryItems.map(item => ({
  product_id: product.id,
  size_table_id: item.sizeTableId || null,  // ← CORRIGIR
  subcategory_size_table_id: item.subcategorySizeTableId || null,  // ← CORRIGIR
  // ... resto
}));
```

---

## ✅ Checklist Final

- [ ] Passo 1: Otimizar query SQL (opcional)
- [ ] Passo 2: Atualizar SizeStep (passar sellerId, identificar tipo, adicionar botão/modal)
- [ ] Passo 3: Criar modal de criação
- [ ] Passo 4: Adicionar `selectedSizeTableType` no wizard.ts
- [ ] Passo 5: Mapear `selectedSizeTable` no PreviewStep
- [ ] Passo 6: Corrigir InventoryItem e mapeamento em product_inventory

## ✅ Verificação de Cobertura

### Necessidades Originais:
1. ✅ **Vendedor cria tabelas customizadas no SizeStep** → PASSO 2 e 3
2. ✅ **Tabelas sobem para o banco** → PASSO 3 (chama funções de criação)
3. ✅ **Tabelas aparecem nos cards e modais** → Já funciona (`getProductSizeChart` busca por ID, sem filtro `created_by`)
4. ✅ **Tabelas só aparecem para criador no wizard** → PASSO 1 (filtro SQL com `sellerId`)
5. ✅ **Tabelas aparecem para todos no modal do app** → Já funciona (`getProductSizeChart` não filtra por `created_by`)
6. ✅ **Produtos salvos com tabelas customizadas** → PASSO 5 e 6 (mapeia corretamente)

### Verificações Adicionais:
- ✅ `getProductSizeChart` (linha 180-245) busca por ID direto, **NÃO filtra por `created_by`** → Correto para modal do app
- ✅ `createCategorySizeTable` e `createSubcategorySizeTable` já aceitam `created_by` → Pronto para uso
- ✅ Interface `SizeData` já existe em `src/lib/size-tables.ts` → Pronto para uso
- ✅ `ProductData` interface já tem `sizeTableId` e `subcategorySizeTableId` → Pronto para uso

## 🎯 Resultado Esperado

- Vendedores podem criar tabelas customizadas durante wizard
- Tabelas aparecem apenas para quem criou (no wizard, via filtro SQL)
- Tabelas são exibidas normalmente no modal do app (para todos, via `getProductSizeChart`)
- Produtos salvos com tabelas customizadas funcionam corretamente
- `product_inventory` tem referência correta às tabelas
