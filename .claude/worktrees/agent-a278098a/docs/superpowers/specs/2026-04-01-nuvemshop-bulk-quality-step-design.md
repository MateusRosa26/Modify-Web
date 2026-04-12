# Nuvemshop Import — Bulk Quality Step

**Data:** 2026-04-01
**Branch:** `nuvemshopfix`
**Status:** Aprovado

## Problema

Produtos importados da Nuvemshop chegam sem dados de qualidade. O seller teria que editar cada produto individualmente no ProductWizard para preencher qualidade, o que é inviável para importações em lote.

## Decisões

1. **Onde:** Novo step dentro do fluxo de importação (`NuvemshopImportFlow.tsx`), entre Review e Import.
2. **Agrupamento:** Grupo único — todos os produtos selecionados recebem a mesma seleção de qualidade. Para qualidades diferentes, o seller faz importações separadas.
3. **Obrigatoriedade:** 100% opcional. O seller pode pular o step sem selecionar nada.

## Fluxo Atualizado

```
Loading → Select → Enrich → Review → Quality (NOVO) → Import
```

O type `Step` passa de `'loading' | 'select' | 'enrich' | 'review' | 'importing'` para incluir `'quality'`.

## UI do Step Quality

### Header
- Titulo: **"Qualidade dos Produtos"**
- Subtexto: *"Defina a qualidade para os X produtos selecionados. Este passo e opcional."*

### Seções (5 seções, todas opcionais)

Idênticas ao `QualityStep.tsx` existente no ProductWizard:

1. **Tecido** — dropdown `<select>` com shortlist filtrada por categoria + botão "Ver Todos"/"Ver Sugestões". Ao selecionar tecido, exibe info (descrição, tipo, gramatura disponível).
2. **Acabamento** — checkboxes com shortlist por categoria + "Ver Todos". Pontos limitados a 2.0 no cálculo (sem bloqueio na UI).
3. **Performance** — checkboxes com shortlist por categoria + "Ver Todos". Validação: impermeável e resistente à água são mutuamente exclusivos (bloqueia seleção).
4. **Confecção** — checkboxes com shortlist por categoria + "Ver Todos". Pontos limitados a 3.0 no cálculo.
5. **Gramatura** — input de peso + select de unidade (GSM/OZ). Só aparece se a subcategoria selecionada no Enrich tiver regra de gramatura aplicável.

### Nível de qualidade calculado
Quando o tecido é selecionado, exibir o nível final calculado (ex: "Premium") em tempo real, usando a mesma lógica de `calculateQualityPoints()` do `useQualitySystem`.

### Footer
- **"Voltar"** — volta ao step Review
- **"Pular"** — quando nenhum campo foi preenchido (qualitySelection fica null)
- **"Continuar"** — quando algo foi selecionado (qualitySelection é passada ao import)

## Dados e Estado

### Estado no NuvemshopImportFlow

```typescript
const [qualitySelection, setQualitySelection] = useState<ProductQualitySelection | null>(null);
```

### Hook reutilizado

```typescript
const qualitySystem = useQualitySystem({
  categoryId,            // do step Enrich
  subcategoryName,       // resolvido a partir de subcategoryId
  initialSelection: null // sempre começa vazio na importação
});
```

O `subcategoryName` precisa ser resolvido: o step Enrich já tem `subcategories` carregado via `useProductSubcategories(categoryId)`. Basta fazer lookup: `subcategories?.find(s => s.id === subcategoryId)?.name`.

### Passagem para import

`handleImport` passa `qualitySelection` para `importProducts`:

```typescript
const handleImport = async () => {
  setStep('importing');
  const enrichment: ImportEnrichment = { gender, category_id: categoryId, subcategory_id: subcategoryId };
  await importProducts(selectedProducts, enrichment, colorMappings, sizeMappings, qualitySelection);
};
```

## Alterações por Arquivo

### 1. `src/components/nuvemshop/NuvemshopImportFlow.tsx`

- Adicionar `'quality'` ao type `Step`
- Adicionar estado `qualitySelection`
- Resolver `subcategoryName` a partir de `subcategoryId` + `subcategories`
- Importar `useQualitySystem` e os tipos necessários
- Renderizar step `quality` com as 5 seções (tecido, acabamento, performance, confecção, gramatura)
- Mudar o botão "Importar" no step Review para navegar ao step Quality
- Lógica de "Pular"/"Continuar" no footer do step Quality
- Importar ícones SVG do QualityStep para as seções
- Importar `groupFabricsByType`, `getFabricTypeCategory`, `FABRIC_TYPE_ORDER` de `@utils/fabric-type-mapping`

### 2. `src/components/nuvemshop/NuvemshopImportFlow.css`

- Adicionar estilos para as seções de qualidade no contexto do import flow
- Reaproveitar padrões visuais do `QualityStep.module.css` (fabric-select, checkbox-grid, grammage-inputs, etc.)
- Manter visual consistente com o restante do import flow (ns-import-*)

### 3. `src/hooks/seller/use-nuvemshop-import.ts`

- Adicionar parâmetro `qualitySelection?: ProductQualitySelection | null` ao `importProducts`
- Passar `quality_selection` no body da chamada à edge function

### 4. `supabase/functions/nuvemshop-import-products/index.ts`

- Receber `quality_selection` do body (opcional)
- Se presente, após inserir o produto via RPC, inserir dados de qualidade:
  - `product_quality`: fabric_id, grammage_weight, grammage_unit, quality_level_id (calculado), total_points
  - `product_quality_finishing`: junction com finishing_ids
  - `product_quality_performance`: junction com performance_ids
  - `product_quality_construction`: junction com construction_ids
- O `quality_level_id` final precisa ser calculado server-side usando a mesma lógica de ascensão do `useQualitySystem` (base do tecido + pontos)
- Se `quality_selection` é null/undefined, não inserir nada — produto fica sem qualidade

### 5. Sem alterações em tipos

- `ProductQualitySelection` já existe em `src/types/product/quality-system.types.ts`
- `ImportEnrichment` não precisa mudar (qualidade vai como parâmetro separado)

## Cálculo de Qualidade Server-Side

A edge function precisa replicar a lógica de cálculo de nível final. Dados necessários:

1. Buscar o `fabric_matrix` pelo `fabric_id` para obter `quality_level_id` (nível base)
2. Buscar o `quality_level` base para obter o `name` (posição na ordem)
3. Somar pontos de finishing (cap 2.0), performance (cap 2.0), construction (cap 3.0), grammage (cap 1.0)
4. Aplicar regra de ascensão:
   - Total >= 6 e construction >= 3 → sobe 2 níveis
   - Total >= 4 e (construction + performance + grammage) >= 2 → sobe 1 nível
   - Caso contrário → nível base
5. Ordem canônica: `basico → qualidade → premium → alta_qualidade → luxo`
6. Buscar o `quality_level` final para obter o `id`

## Fora de Escopo

- Qualidade por produto individual na importação (sempre bulk)
- Edição de qualidade pós-importação (já existe no ProductWizard)
- Validação de campos de qualidade como bloqueio de importação (tudo opcional)
