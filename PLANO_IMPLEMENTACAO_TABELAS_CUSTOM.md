# Plano de Implementação: Tabelas de Tamanho Customizadas

## Objetivo
Permitir que vendedores criem tabelas customizadas no SizeStep durante a criação de produto. Essas tabelas devem ser salvas no banco e aparecer corretamente nos cards e modais de produto.

## Estrutura do Banco (Confirmada via MCP)
- `category_size_tables` e `subcategory_size_tables` têm campo `created_by` (uuid, nullable)
- `products` tem `size_chart_id` e `subcategory_size_chart_id` (uuid, nullable)
- `product_inventory` tem `size_table_id` e `subcategory_size_table_id` (uuid, nullable)
- Estrutura está pronta para uso

## Problemas Identificados

1. **SizeStep**: Não passa `sellerId` para o hook `useProductSizeTables`
2. **SizeStep**: Não identifica se tabela selecionada é `category` ou `subcategory`
3. **SizeStep**: Não tem botão/modal para criar nova tabela
4. **wizard.ts**: Falta campo `selectedSizeTableType` no `WizardData`
5. **PreviewStep**: Não mapeia `selectedSizeTable` para `productData.sizeTableId` ou `subcategorySizeTableId`
6. **PreviewStep**: Não passa `sizeTableId`/`subcategorySizeTableId` para `inventoryItems`
7. **product-creation.ts**: `InventoryItem` não tem campos `sizeTableId` e `subcategorySizeTableId`
8. **product-creation.ts**: Sempre salva `null` em `product_inventory.size_table_id` e `subcategory_size_table_id`

## Passos de Implementação

### PASSO 1: Atualizar Tipos (wizard.ts)
- Adicionar `selectedSizeTableType?: 'category' | 'subcategory'` no `WizardData`

### PASSO 2: Atualizar SizeStep
- Passar `data.sellerId` para `useProductSizeTables` (linha 24)
- Identificar tipo da tabela ao selecionar (verificar se está em `subcategoryTables` ou `categoryTables`)
- Atualizar `onUpdate` com `selectedSizeTableType` no `handleTableChange`
- Adicionar proteção no `handleTableChange`: `if (!sizeTablesData) return;` no início da função
- Corrigir `useEffect` de seleção automática (linha 28-37):
  - Verificar primeiro se `data.selectedSizeTable` já existe (se sim, usar ela e retornar)
  - Só selecionar automaticamente se não houver seleção prévia
  - Adicionar `data.selectedSizeTable` nas dependências do `useEffect`
- Adicionar botão "Criar Nova Tabela" (visível apenas se `data.sellerId` existe)
- Adicionar estado `const [showCreateModal, setShowCreateModal] = useState(false);`
- Renderizar modal `CreateSizeTableModal` quando `showCreateModal` for true
- Importar modal: `import CreateSizeTableModal from '../../../components/product-wizard/CreateSizeTableModal';`

### PASSO 3: Criar Modal de Criação (CreateSizeTableModal.tsx)
- Criar novo arquivo em `src/components/product-wizard/`
- Importar `useQueryClient` do `@tanstack/react-query` para invalidar cache
- Interface: `isOpen`, `onClose`, `onTableCreated`, `sellerId`, `categoryId`, `subcategoryId`, `gender`
- Formulário com: nome (obrigatório, min 3 chars), descrição (opcional)
- Editor dinâmico de tamanhos: adicionar/remover tamanhos
- Cada tamanho: `size` (texto) e `measurements` (objeto/string) - usar interface `SizeData` de `size-tables.ts`
- Validações antes de salvar:
  - Verificar se `sellerId`, `categoryId`, `gender` existem
  - Nome com pelo menos 3 caracteres
  - Pelo menos um tamanho adicionado
  - Tamanhos únicos (sem duplicatas)
- Decidir tipo: se `subcategoryId` existe E não é `null` → `subcategory`, senão → `category`
- Chamar `createCategorySizeTable` ou `createSubcategorySizeTable` de `src/lib/size-tables.ts`
- Passar `created_by: sellerId` no objeto de dados
- Após sucesso: 
  - Invalidar cache: `queryClient.invalidateQueries({ queryKey: ['product-size-tables', subcategoryId, categoryId, gender, sellerId] })`
  - Chamar `onTableCreated(tableId, tableType)` com o tipo correto
- Tratamento de erro: exibir mensagem, não fechar modal

### PASSO 4: Otimizar Query SQL (useProductSizeTables.ts) - OPCIONAL
- Adicionar filtro `.or('created_by.is.null,created_by.eq.' + sellerId)` nas queries quando `sellerId` fornecido
- Remover filtro JavaScript (linhas 87-94) após implementar filtro SQL

### PASSO 5: Corrigir PreviewStep
- No `productData` (linha 171-193), adicionar campos:
  - `sizeTableId: data.selectedSizeTableType === 'category' ? data.selectedSizeTable : undefined`
  - `subcategorySizeTableId: data.selectedSizeTableType === 'subcategory' ? data.selectedSizeTable : undefined`
- No mapeamento de `inventoryItems` (linha 227-251), adicionar campos:
  - `sizeTableId: productData.sizeTableId`
  - `subcategorySizeTableId: productData.subcategorySizeTableId`
- **IMPORTANTE**: Garantir que `productData` é criado ANTES de `inventoryItems` (já está correto no código)

### PASSO 6: Corrigir product-creation.ts
- Adicionar `sizeTableId?: string` e `subcategorySizeTableId?: string` na interface `InventoryItem`
- Mapear corretamente `item.sizeTableId` → `inventoryData.size_table_id`
- Mapear corretamente `item.subcategorySizeTableId` → `inventoryData.subcategory_size_table_id`

## Ordem de Execução
1. Passo 1 (tipos) - Base para outros passos
2. Passo 2 (SizeStep) - Funcionalidade principal
3. Passo 3 (Modal) - Necessário para criar tabelas
4. Passo 5 (PreviewStep) - Necessário antes do Passo 6
5. Passo 6 (product-creation) - Finaliza salvamento
6. Passo 4 (Otimização) - Pode ser feito depois, é opcional

## Checklist Final
- [ ] Passo 1: Adicionar `selectedSizeTableType` em wizard.ts
- [ ] Passo 2: Atualizar SizeStep (passar sellerId, identificar tipo, botão/modal)
- [ ] Passo 3: Criar modal de criação com validações
- [ ] Passo 5: Mapear selectedSizeTable no PreviewStep
- [ ] Passo 6: Corrigir InventoryItem e mapeamento em product_inventory
- [ ] Passo 4: Otimizar query SQL (opcional)

## Verificações Pós-Implementação
- Tabelas customizadas aparecem apenas para criador no wizard (via filtro SQL/JS)
- Tabelas customizadas aparecem para todos no modal do app (via `getProductSizeChart` que busca por ID)
- Produtos salvos com tabelas customizadas funcionam corretamente
- `product_inventory` tem referência correta às tabelas
