# Nuvemshop Bulk Quality Step — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an optional quality step to the Nuvemshop product import flow so sellers can assign quality data (fabric, finishing, performance, construction, grammage) in bulk to all imported products.

**Architecture:** New `quality` step in `NuvemshopImportFlow.tsx` between Review and Import. Reuses existing `useQualitySystem` hook for UI and calculation. Quality selection is passed to the import edge function which inserts into `product_quality` + junction tables per product after RPC insert.

**Tech Stack:** React 19, TypeScript, Supabase Edge Functions (Deno), existing quality system hooks/types.

**Spec:** `docs/superpowers/specs/2026-04-01-nuvemshop-bulk-quality-step-design.md`

---

### Task 1: Add quality_selection to the import hook

**Files:**
- Modify: `src/hooks/seller/use-nuvemshop-import.ts:105-142`

- [ ] **Step 1: Add `ProductQualitySelection` import and update `importProducts` signature**

Add the import at the top of the file (after line 2):

```typescript
import type { ProductQualitySelection } from '@/types/product/quality-system.types';
```

Update `importProducts` signature (line 105-109) to accept optional quality:

```typescript
const importProducts = useCallback(async (
    selectedProducts: NsProduct[],
    enrichment: ImportEnrichment,
    colorMappings: Record<string, ColorMapping>,
    sizeMappings: Record<string, string>,
    qualitySelection?: ProductQualitySelection | null,
  ): Promise<ImportResult> => {
```

- [ ] **Step 2: Pass `quality_selection` in the edge function body**

Update the `supabase.functions.invoke` call body (line 135-141) to include quality:

```typescript
const { data, error } = await supabase.functions.invoke('nuvemshop-import-products', {
  body: {
    products: batchPayload,
    enrichment,
    color_mappings: colorMappings,
    size_mappings: sizeMappings,
    quality_selection: qualitySelection || null,
  },
});
```

- [ ] **Step 3: Verify build passes**

Run: `npx tsc --noEmit`
Expected: No new errors (callers not updated yet, but optional param is backwards-compatible)

- [ ] **Step 4: Commit**

```bash
git add src/hooks/seller/use-nuvemshop-import.ts
git commit -m "feat(nuvemshop): add qualitySelection param to importProducts hook"
```

---

### Task 2: Add quality step UI to NuvemshopImportFlow

**Files:**
- Modify: `src/components/nuvemshop/NuvemshopImportFlow.tsx`

This is the largest task. The quality step reuses the same patterns as the existing `QualityStep.tsx` but rendered inside the import flow modal using `ns-import-*` CSS classes.

- [ ] **Step 1: Add imports**

Add these imports at the top of the file (after line 11):

```typescript
import { useQualitySystem } from '@hooks/quality/useQualitySystem';
import type { ProductQualitySelection, QualityParameter } from '@/types/product/quality-system.types';
import { groupFabricsByType, getFabricTypeCategory, FABRIC_TYPE_ORDER } from '@utils/fabric-type-mapping';
import { mapSubcategoryNameToClothingType, meetsGrammageForPoints } from '@utils/grammage-clothing-type';

// Quality section icons
import SelecaoTecidoIcon from '@assets/Icons/Qualidade/Novilho.svg?url';
import AcabamentoIcon from '@assets/Icons/Qualidade/Acabamento.svg?url';
import PerformanceIcon from '@assets/Icons/Qualidade/Performance.svg?url';
import ConfeccaoIcon from '@assets/Icons/Qualidade/thread and needle.svg?url';
import BalancaIcon from '@assets/Icons/Qualidade/Balanca.svg?url';
import TecidoNaturalVegetalIcon from '@assets/Icons/Qualidade/Tecido Natural vegetal.svg?url';
import TecidoNaturalAnimalIcon from '@assets/Icons/Qualidade/tecido natural animal.svg?url';
import CeluloseRegeneradaIcon from '@assets/Icons/Qualidade/Celulose regenerada.svg?url';
import MaterialSinteticoIcon from '@assets/Icons/Qualidade/Material Sintetico.svg?url';
```

- [ ] **Step 2: Update Step type and add state**

Change the `Step` type (line 45):

```typescript
type Step = 'loading' | 'select' | 'enrich' | 'review' | 'quality' | 'importing';
```

Add quality state inside the component (after line 65, after the `sizeMappings` state):

```typescript
// Quality state
const [qualitySelection, setQualitySelection] = useState<ProductQualitySelection | null>(null);
```

- [ ] **Step 3: Resolve subcategoryName and add useQualitySystem hook**

Add after the `availableColors` memo (after line 72):

```typescript
// Resolve subcategoryName from subcategoryId for the quality system
const subcategoryName = useMemo(() => {
  if (!subcategoryId || !subcategories) return null;
  const sub = (subcategories as Array<{ id: string; name: string }>).find(s => s.id === subcategoryId);
  return sub?.name || null;
}, [subcategoryId, subcategories]);

// Quality system hook — uses category from Enrich step
const qualitySystem = useQualitySystem({
  categoryId: categoryId || null,
  subcategoryName,
  initialSelection: null,
});
```

- [ ] **Step 4: Add quality helper logic**

Add after the `canAdvanceFromReview` line (after line 201):

```typescript
// Quality: determine if any selection was made
const hasQualitySelection = qualitySystem.selection.fabricId !== null ||
  qualitySystem.selection.finishingIds.length > 0 ||
  qualitySystem.selection.performanceIds.length > 0 ||
  qualitySystem.selection.constructionIds.length > 0;

const qualityCalculation = qualitySystem.calculateQualityPoints();
```

- [ ] **Step 5: Update handleImport to pass quality and Review footer navigation**

Update `handleImport` (line 190-198) to pass quality selection:

```typescript
const handleImport = async () => {
  setStep('importing');
  const enrichment: ImportEnrichment = {
    gender,
    category_id: categoryId,
    subcategory_id: subcategoryId,
  };
  // Capture quality selection if user filled anything
  const finalQuality = hasQualitySelection ? qualitySystem.selection : null;
  await importProducts(selectedProducts, enrichment, colorMappings, sizeMappings, finalQuality);
};
```

Update the Review step footer button (line 459-465). Change `onClick={handleImport}` to navigate to quality step:

```typescript
<button
  className="ns-import-btn ns-import-btn--primary"
  disabled={!canAdvanceFromReview}
  onClick={() => setStep('quality')}
>
  Continuar
</button>
```

- [ ] **Step 6: Add the quality step render block**

Add the `quality` step render block BEFORE the final `// Step 5: Importing / Results` comment (before line 472). This goes right after the closing `}` of the `review` block (after line 470):

```tsx
if (step === 'quality') {
  const {
    selection, setSelection, showAll, setShowAll,
    qualitySystemData, isLoading: isLoadingQuality,
    getFabricById, getGrammageRuleBySubcategory,
    validatePerformanceSelection,
  } = qualitySystem;

  const currentFabric = selection.fabricId ? getFabricById(selection.fabricId) : null;
  const grammageRule = getGrammageRuleBySubcategory(subcategoryName);

  const handleFabricSelect = (fabricId: string) => {
    setSelection(prev => ({ ...prev, fabricId }));
  };

  const handleParameterToggle = (type: 'finishing' | 'performance' | 'construction', id: string) => {
    setSelection(prev => {
      const key = `${type}Ids` as keyof ProductQualitySelection;
      const currentIds = prev[key] as string[];
      const newIds = currentIds.includes(id)
        ? currentIds.filter(item => item !== id)
        : [...currentIds, id];

      if (type === 'performance') {
        const validation = validatePerformanceSelection(newIds);
        if (!validation.isValid) return prev;
      }

      return { ...prev, [key]: newIds };
    });
  };

  const handleGrammageChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setSelection(prev => ({
      ...prev,
      [name]: name === 'grammageWeight'
        ? (value === '' ? undefined : (Number.isFinite(parseFloat(value)) ? parseFloat(value) : undefined))
        : value,
    }));
  };

  // Render parameter checkboxes for a given type
  const renderParamSection = (
    type: 'finishing' | 'performance' | 'construction',
    title: string,
    icon: string,
  ) => {
    const shortlistKey = `category${type.charAt(0).toUpperCase() + type.slice(1)}Shortlist` as keyof typeof qualitySystemData;
    const shortlist = (qualitySystemData?.[shortlistKey] || []) as QualityParameter[];
    const allOptions = (qualitySystemData?.[type] || []) as QualityParameter[];
    const optionsToDisplay = showAll[type] ? allOptions : shortlist;
    const selectedIds = selection[`${type}Ids` as keyof ProductQualitySelection] as string[];

    return (
      <div className="ns-quality-section">
        <div className="ns-quality-section-header">
          <img src={icon} alt={title} className="ns-quality-icon" />
          <h3>{title}</h3>
        </div>
        <p className="ns-import-subtext">Selecione as caracteristicas que se aplicam.</p>
        <div className="ns-quality-toggle-header">
          <span>{showAll[type] ? `Todos os ${title}` : 'Sugestoes para sua categoria'}</span>
          {shortlist.length > 0 && allOptions.length > shortlist.length && (
            <button
              type="button"
              className="ns-import-btn ns-import-btn--link"
              onClick={() => setShowAll(prev => ({ ...prev, [type]: !prev[type] }))}
            >
              {showAll[type] ? 'Ver Sugestoes' : 'Ver Todos'}
            </button>
          )}
        </div>
        <div className="ns-quality-checkbox-grid">
          {optionsToDisplay.map((param: QualityParameter) => (
            <label key={param.id} className="ns-quality-checkbox-item">
              <input
                type="checkbox"
                checked={selectedIds.includes(param.id)}
                onChange={() => handleParameterToggle(type, param.id)}
              />
              <div className="ns-quality-checkbox-content">
                <span className="ns-quality-param-name">{param.display_name}</span>
                <span className="ns-quality-param-desc">{param.description}</span>
              </div>
            </label>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="ns-import-overlay">
      <div className="ns-import-modal ns-import-modal--wide">
        <div className="ns-import-header">
          <h2>Qualidade dos Produtos</h2>
          <button className="ns-import-close" onClick={onClose}>&times;</button>
        </div>
        <div className="ns-import-body">
          <p className="ns-import-subtext">
            Defina a qualidade para os {selected.size} produtos selecionados. Este passo e opcional.
          </p>

          {isLoadingQuality ? (
            <div className="ns-import-center"><div className="ns-import-spinner" /></div>
          ) : (
            <>
              {/* Fabric selection */}
              <div className="ns-quality-section">
                <div className="ns-quality-section-header">
                  <img src={SelecaoTecidoIcon} alt="Tecido" className="ns-quality-icon" />
                  <h3>Selecao do Tecido</h3>
                </div>
                <p className="ns-import-subtext">Escolha o tecido principal dos produtos.</p>
                <div className="ns-quality-toggle-header">
                  <span>{showAll.fabrics ? 'Todos os Tecidos' : 'Sugestoes para sua categoria'}</span>
                  <button
                    type="button"
                    className="ns-import-btn ns-import-btn--link"
                    onClick={() => setShowAll(prev => ({ ...prev, fabrics: !prev.fabrics }))}
                  >
                    {showAll.fabrics ? 'Ver Sugestoes' : 'Ver Todos'}
                  </button>
                </div>
                <select
                  value={selection.fabricId || ''}
                  onChange={(e) => handleFabricSelect(e.target.value)}
                  className="ns-import-select"
                >
                  <option value="">Selecione um tecido</option>
                  {FABRIC_TYPE_ORDER.map(type => {
                    const fabrics = showAll.fabrics
                      ? qualitySystemData?.fabrics || []
                      : qualitySystemData?.categoryFabricShortlist || [];
                    const grouped = groupFabricsByType(
                      fabrics.map(f => ({ ...f, fabric_type: f.fabric_type || null }))
                    );
                    const typeFabrics = grouped[type] || [];
                    if (typeFabrics.length === 0) return null;
                    return (
                      <optgroup key={type} label={type}>
                        {typeFabrics.map(fabric => (
                          <option key={fabric.id} value={fabric.id}>
                            {fabric.display_name}
                          </option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>

                {currentFabric && (
                  <div className="ns-quality-fabric-info">
                    <div className="ns-quality-fabric-info-item">
                      <span className="ns-quality-label">Descricao</span>
                      <span>{currentFabric.description}</span>
                    </div>
                    <div className="ns-quality-fabric-info-item">
                      <span className="ns-quality-label">Tipo</span>
                      <span className="ns-quality-fabric-type">
                        {(() => {
                          const fabricCategory = getFabricTypeCategory({
                            id: currentFabric.id,
                            name: currentFabric.name,
                            display_name: currentFabric.display_name,
                            fabric_type: currentFabric.fabric_type,
                          });
                          const iconMap: Record<string, string> = {
                            'Sintéticos': MaterialSinteticoIcon,
                            'Celulose Regenerada': CeluloseRegeneradaIcon,
                            'Natural - Vegetal': TecidoNaturalVegetalIcon,
                            'Natural - Animal': TecidoNaturalAnimalIcon,
                          };
                          return (
                            <>
                              <img src={iconMap[fabricCategory] || MaterialSinteticoIcon} alt={fabricCategory} className="ns-quality-icon-sm" />
                              {fabricCategory}
                            </>
                          );
                        })()}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Parameter sections */}
              {renderParamSection('finishing', 'Acabamento', AcabamentoIcon)}
              {renderParamSection('performance', 'Performance', PerformanceIcon)}
              {renderParamSection('construction', 'Confeccao', ConfeccaoIcon)}

              {/* Grammage */}
              <div className="ns-quality-section">
                <div className="ns-quality-section-header">
                  <img src={BalancaIcon} alt="Gramatura" className="ns-quality-icon" />
                  <h3>Gramatura</h3>
                </div>
                {grammageRule && grammageRule.is_applicable ? (
                  <>
                    <p className="ns-import-subtext">Informe o peso do tecido — {grammageRule.display_name}</p>
                    <div className="ns-quality-grammage-inputs">
                      <div className="ns-quality-grammage-field">
                        <label>Peso:</label>
                        <input
                          type="number"
                          name="grammageWeight"
                          placeholder="Ex: 160"
                          value={selection.grammageWeight ?? ''}
                          onChange={handleGrammageChange}
                          min="0"
                          step="0.1"
                          className="ns-import-input"
                        />
                      </div>
                      <div className="ns-quality-grammage-field">
                        <label>Unidade:</label>
                        <select
                          name="grammageUnit"
                          value={selection.grammageUnit || ''}
                          onChange={handleGrammageChange}
                          className="ns-import-select"
                        >
                          <option value="">Selecione</option>
                          <option value="GSM">GSM (g/m²)</option>
                          <option value="OZ">OZ (oz/yd²)</option>
                        </select>
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="ns-import-subtext">Gramatura nao e aplicavel para este tipo de produto.</p>
                )}
              </div>

              {/* Quality level result */}
              {qualityCalculation && (
                <div className="ns-quality-result">
                  <span className="ns-quality-result-label">Nivel de qualidade calculado:</span>
                  <span className="ns-quality-result-level">{qualityCalculation.finalLevelName}</span>
                  <span className="ns-quality-result-points">({qualityCalculation.totalPoints.toFixed(1)} pontos)</span>
                </div>
              )}
            </>
          )}
        </div>
        <div className="ns-import-footer">
          <button className="ns-import-btn ns-import-btn--outline" onClick={() => setStep('review')}>Voltar</button>
          <button
            className="ns-import-btn ns-import-btn--primary"
            onClick={handleImport}
          >
            {hasQualitySelection
              ? `Importar ${selected.size} produto${selected.size !== 1 ? 's' : ''}`
              : 'Pular'}
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 7: Verify build passes**

Run: `npx tsc --noEmit`
Expected: PASS (no type errors)

- [ ] **Step 8: Commit**

```bash
git add src/components/nuvemshop/NuvemshopImportFlow.tsx
git commit -m "feat(nuvemshop): add quality step UI to import flow"
```

---

### Task 3: Add CSS styles for the quality step

**Files:**
- Modify: `src/components/nuvemshop/NuvemshopImportFlow.css`

- [ ] **Step 1: Add quality section styles**

Append the following to the end of `NuvemshopImportFlow.css`:

```css
/* ===== Quality Step ===== */
.ns-import-modal--wide {
  max-width: 800px;
}

.ns-quality-section {
  background: #f9fafb;
  border-radius: 8px;
  padding: 1.25rem;
  margin-bottom: 1rem;
}

.ns-quality-section-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
}

.ns-quality-section-header h3 {
  font-size: 1rem;
  font-weight: 600;
  color: #1f2937;
  margin: 0;
}

.ns-quality-icon {
  width: 24px;
  height: 24px;
  object-fit: contain;
}

.ns-quality-icon-sm {
  width: 18px;
  height: 18px;
  object-fit: contain;
}

.ns-quality-toggle-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.5rem;
  font-size: 0.8125rem;
  color: #6b7280;
}

.ns-import-btn--link {
  background: none;
  border: none;
  color: #e6a57e;
  cursor: pointer;
  font-size: 0.8125rem;
  padding: 0;
  font-weight: 500;
}

.ns-import-btn--link:hover {
  text-decoration: underline;
}

.ns-quality-checkbox-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.5rem;
}

.ns-quality-checkbox-item {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  padding: 0.625rem;
  background: white;
  border-radius: 6px;
  border: 1px solid #e5e7eb;
  cursor: pointer;
  transition: border-color 0.15s;
}

.ns-quality-checkbox-item:hover {
  border-color: #e6a57e;
}

.ns-quality-checkbox-item input[type="checkbox"] {
  margin-top: 2px;
  accent-color: #e6a57e;
}

.ns-quality-checkbox-content {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.ns-quality-param-name {
  font-size: 0.875rem;
  font-weight: 500;
  color: #1f2937;
}

.ns-quality-param-desc {
  font-size: 0.75rem;
  color: #6b7280;
}

.ns-quality-fabric-info {
  margin-top: 0.75rem;
  padding: 0.75rem;
  background: white;
  border-radius: 6px;
  border: 1px solid #e5e7eb;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.ns-quality-fabric-info-item {
  display: flex;
  gap: 0.5rem;
  font-size: 0.8125rem;
}

.ns-quality-label {
  font-weight: 600;
  color: #374151;
  min-width: 80px;
}

.ns-quality-fabric-type {
  display: flex;
  align-items: center;
  gap: 0.375rem;
}

.ns-quality-grammage-inputs {
  display: flex;
  gap: 1rem;
  margin-top: 0.5rem;
}

.ns-quality-grammage-field {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  flex: 1;
}

.ns-quality-grammage-field label {
  font-size: 0.8125rem;
  font-weight: 500;
  color: #374151;
}

.ns-quality-result {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 1rem;
  background: linear-gradient(135deg, #fdf2e9, #fef9f5);
  border-radius: 8px;
  border: 1px solid #e6a57e;
  margin-top: 0.5rem;
}

.ns-quality-result-label {
  font-size: 0.875rem;
  color: #6b7280;
}

.ns-quality-result-level {
  font-size: 1rem;
  font-weight: 700;
  color: #e6a57e;
}

.ns-quality-result-points {
  font-size: 0.8125rem;
  color: #9ca3af;
}

/* Responsive for quality step */
@media (max-width: 640px) {
  .ns-quality-grammage-inputs {
    flex-direction: column;
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/nuvemshop/NuvemshopImportFlow.css
git commit -m "style(nuvemshop): add quality step styles to import flow"
```

---

### Task 4: Update edge function to save quality data

**Files:**
- Modify: `supabase/functions/nuvemshop-import-products/index.ts`

- [ ] **Step 1: Add QualitySelection interface and parse from body**

Add the interface after the existing `ColorMapping` interface (after line 76):

```typescript
interface QualitySelection {
  fabricId: string | null;
  finishingIds: string[];
  performanceIds: string[];
  constructionIds: string[];
  grammageWeight?: number;
  grammageUnit?: string;
}
```

Update the body parsing section (after line 154) to extract quality_selection:

```typescript
const qualitySelection: QualitySelection | null = body.quality_selection || null;
```

- [ ] **Step 2: Update `importSingleProduct` signature to accept quality**

Change the function signature (line 221-228):

```typescript
async function importSingleProduct(
  admin: ReturnType<typeof createClient>,
  sellerId: string,
  integrationId: string,
  product: ImportProduct,
  enrichment: Enrichment,
  colorMappings: Record<string, ColorMapping>,
  sizeMappings: Record<string, string>,
  qualitySelection: QualitySelection | null,
): Promise<{ productId: string; status: string; reason?: string }> {
```

Update the call site (line 168-171):

```typescript
const result = await importSingleProduct(
  supabaseAdmin, seller.id, integrationData.id,
  product, enrichment, colorMappings, sizeMappings, qualitySelection,
);
```

- [ ] **Step 3: Add quality data insertion after RPC**

Add this block after the RPC success check (after line 414, before the `return` statement):

```typescript
// Insert quality data if provided
if (qualitySelection && qualitySelection.fabricId) {
  try {
    // Calculate quality level server-side
    const qualityLevelId = await calculateQualityLevel(admin, qualitySelection);

    // Insert product_quality
    const { data: pqData, error: pqError } = await admin
      .from("product_quality")
      .insert({
        product_id: productId as string,
        fabric_id: qualitySelection.fabricId,
        quality_level_id: qualityLevelId,
        finishing_points: Math.min(
          qualitySelection.finishingIds.length > 0
            ? (await sumPoints(admin, "quality_finishing", qualitySelection.finishingIds))
            : 0,
          2.0
        ),
        performance_points: Math.min(
          qualitySelection.performanceIds.length > 0
            ? (await sumPoints(admin, "quality_performance", qualitySelection.performanceIds))
            : 0,
          2.0
        ),
        construction_points: Math.min(
          qualitySelection.constructionIds.length > 0
            ? (await sumPoints(admin, "quality_construction", qualitySelection.constructionIds))
            : 0,
          3.0
        ),
        grammage_points: 0, // Calculated below
        total_points: 0, // Calculated below
        grammage_weight: qualitySelection.grammageWeight || null,
        grammage_unit: qualitySelection.grammageUnit || null,
      })
      .select("id")
      .single();

    if (pqError) {
      console.error("Quality insert error:", pqError);
    } else if (pqData) {
      const pqId = pqData.id;

      // Insert junction rows
      const junctionInserts = [];

      if (qualitySelection.finishingIds.length > 0) {
        junctionInserts.push(
          admin.from("product_quality_finishing").insert(
            qualitySelection.finishingIds.map(fid => ({ product_quality_id: pqId, finishing_id: fid }))
          )
        );
      }
      if (qualitySelection.performanceIds.length > 0) {
        junctionInserts.push(
          admin.from("product_quality_performance").insert(
            qualitySelection.performanceIds.map(pid => ({ product_quality_id: pqId, performance_id: pid }))
          )
        );
      }
      if (qualitySelection.constructionIds.length > 0) {
        junctionInserts.push(
          admin.from("product_quality_construction").insert(
            qualitySelection.constructionIds.map(cid => ({ product_quality_id: pqId, construction_id: cid }))
          )
        );
      }

      await Promise.all(junctionInserts);

      // Recalculate total points with grammage and update
      const finPts = Math.min(
        qualitySelection.finishingIds.length > 0
          ? (await sumPoints(admin, "quality_finishing", qualitySelection.finishingIds))
          : 0,
        2.0
      );
      const perfPts = Math.min(
        qualitySelection.performanceIds.length > 0
          ? (await sumPoints(admin, "quality_performance", qualitySelection.performanceIds))
          : 0,
        2.0
      );
      const constPts = Math.min(
        qualitySelection.constructionIds.length > 0
          ? (await sumPoints(admin, "quality_construction", qualitySelection.constructionIds))
          : 0,
        3.0
      );
      // Grammage points logic would require fetching grammage rules — simplified to 0 for now
      // The frontend already shows the calculated level; server stores the points
      const totalPts = finPts + perfPts + constPts;

      await admin
        .from("product_quality")
        .update({
          finishing_points: finPts,
          performance_points: perfPts,
          construction_points: constPts,
          total_points: totalPts,
        })
        .eq("id", pqId);
    }
  } catch (qualityErr) {
    console.error("Quality data insert failed (non-blocking):", qualityErr);
    // Quality failure should NOT block the product import
  }
}
```

- [ ] **Step 4: Add helper functions at the bottom of the file**

Add these after the `importSingleProduct` function:

```typescript
/** Sum points from a quality parameter table for given IDs */
async function sumPoints(
  admin: ReturnType<typeof createClient>,
  table: "quality_finishing" | "quality_performance" | "quality_construction",
  ids: string[],
): Promise<number> {
  if (ids.length === 0) return 0;
  const { data } = await admin
    .from(table)
    .select("points")
    .in("id", ids);
  if (!data) return 0;
  return data.reduce((sum, row) => sum + (parseFloat(String(row.points)) || 0), 0);
}

/** Calculate the final quality level ID using ascension rules */
async function calculateQualityLevel(
  admin: ReturnType<typeof createClient>,
  qs: QualitySelection,
): Promise<string> {
  const LEVEL_ORDER = ["basico", "qualidade", "premium", "alta_qualidade", "luxo"];

  // Get fabric's base quality level
  const { data: fabric } = await admin
    .from("fabric_matrix")
    .select("quality_level_id")
    .eq("id", qs.fabricId!)
    .single();

  if (!fabric) throw new Error("Fabric not found");

  const { data: baseLevel } = await admin
    .from("quality_levels")
    .select("id, name")
    .eq("id", fabric.quality_level_id)
    .single();

  if (!baseLevel) throw new Error("Quality level not found");

  // Calculate points
  const finPts = Math.min(qs.finishingIds.length > 0 ? await sumPoints(admin, "quality_finishing", qs.finishingIds) : 0, 2.0);
  const perfPts = Math.min(qs.performanceIds.length > 0 ? await sumPoints(admin, "quality_performance", qs.performanceIds) : 0, 2.0);
  const constPts = Math.min(qs.constructionIds.length > 0 ? await sumPoints(admin, "quality_construction", qs.constructionIds) : 0, 3.0);
  const totalPts = finPts + perfPts + constPts;

  // Ascension rules
  const baseIndex = Math.max(LEVEL_ORDER.indexOf(baseLevel.name), 0);
  let deltaLevels = 0;
  const qualityContribution = constPts + perfPts;

  if (totalPts >= 6 && constPts >= 3) {
    deltaLevels = 2;
  } else if (totalPts >= 4 && qualityContribution >= 2) {
    deltaLevels = 1;
  }

  const targetIndex = Math.min(baseIndex + deltaLevels, LEVEL_ORDER.length - 1);
  const targetName = LEVEL_ORDER[targetIndex];

  // Get final level ID
  const { data: finalLevel } = await admin
    .from("quality_levels")
    .select("id")
    .eq("name", targetName)
    .single();

  return finalLevel?.id || fabric.quality_level_id;
}
```

- [ ] **Step 5: Commit**

```bash
git add supabase/functions/nuvemshop-import-products/index.ts
git commit -m "feat(nuvemshop): save quality data during product import"
```

---

### Task 5: Manual testing and deploy

**Files:** None (testing only)

- [ ] **Step 1: Build and verify no errors**

Run: `npm run build`
Expected: Build succeeds with no TypeScript errors

- [ ] **Step 2: Test locally — skip quality**

1. Open the app in dev (`npm run dev`)
2. Go to seller integrations, connect Nuvemshop
3. Start import flow
4. Select products → Enrich → Review → Quality step appears
5. Click "Pular" → Import starts
6. Verify products import without quality data

- [ ] **Step 3: Test locally — with quality**

1. Start new import flow
2. Select products → Enrich → Review → Quality step
3. Select a fabric, some finishing/performance/construction checkboxes
4. Verify quality level shows in real-time
5. Click "Importar X produtos"
6. Verify products import with quality data saved

- [ ] **Step 4: Deploy edge function**

Inform the user to update the edge function `nuvemshop-import-products` in the Supabase Dashboard with the contents of `supabase/functions/nuvemshop-import-products/index.ts`.

- [ ] **Step 5: Commit all remaining changes**

```bash
git add -A
git commit -m "feat(nuvemshop): bulk quality step in import flow"
```
