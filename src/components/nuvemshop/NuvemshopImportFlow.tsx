/**
 * NuvemshopImportFlow — Modal fullscreen com 5 etapas para importar produtos.
 * 1. Carregar catalogo  2. Selecionar produtos  3. Preencher dados
 * 4. Revisar mapeamento  5. Importando / Resultado
 */

import React, { useState, useEffect, useMemo } from 'react';
import { useNuvemshopImport, type NsProduct, type ImportEnrichment, type ColorMapping } from '@hooks/seller/use-nuvemshop-import';
import { useProductCategories, useProductSubcategories } from '@hooks/product/use-product-categories';
import { useProductColors } from '@hooks/product/use-product-colors';
import { useAuth } from '@contexts/AuthContext';
import './NuvemshopImportFlow.css';

interface Props {
  onClose: () => void;
}

// Common color synonyms for auto-matching
const COLOR_SYNONYMS: Record<string, string[]> = {
  'preto': ['preto', 'black', 'negro'],
  'branco': ['branco', 'white', 'off white', 'off-white', 'offwhite'],
  'bege': ['bege', 'beige', 'cru', 'nude', 'areia'],
  'azul marinho': ['azul marinho', 'marinho', 'navy', 'dark blue'],
  'azul': ['azul', 'blue', 'azul royal', 'azul claro', 'celeste'],
  'vermelho': ['vermelho', 'red', 'rubro'],
  'verde': ['verde', 'green'],
  'amarelo': ['amarelo', 'yellow'],
  'rosa': ['rosa', 'pink', 'rose'],
  'cinza': ['cinza', 'grey', 'gray', 'grafite', 'chumbo'],
  'marrom': ['marrom', 'brown', 'chocolate', 'cafe', 'caramelo', 'terracota'],
  'roxo': ['roxo', 'purple', 'violeta', 'lilas'],
  'laranja': ['laranja', 'orange', 'coral'],
  'bordo': ['bordo', 'vinho', 'burgundy', 'marsala', 'wine'],
};

// Size normalization
const SIZE_NORMALIZATIONS: Record<string, string> = {
  'pequeno': 'P', 'small': 'P', 'pp': 'PP',
  'medio': 'M', 'medium': 'M',
  'grande': 'G', 'large': 'G',
  'extra grande': 'GG', 'extra large': 'GG', 'xl': 'GG', 'xg': 'GG',
  'extra extra grande': 'XG', 'xxl': 'XG', '2xl': 'XG',
};

type Step = 'loading' | 'select' | 'enrich' | 'review' | 'importing';

export const NuvemshopImportFlow: React.FC<Props> = ({ onClose }) => {
  const { user } = useAuth();
  const {
    nsProducts, totalProducts, isFetching, fetchError,
    fetchProducts, isImporting, importProgress, importResults, importProducts,
  } = useNuvemshopImport();

  const [step, setStep] = useState<Step>('loading');
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [searchTerm, setSearchTerm] = useState('');

  // Enrichment state
  const [gender, setGender] = useState<string>('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [subcategoryId, setSubcategoryId] = useState<string>('');

  // Color/size mappings
  const [colorMappings, setColorMappings] = useState<Record<string, ColorMapping>>({});
  const [sizeMappings, setSizeMappings] = useState<Record<string, string>>({});

  // Hooks for categories and colors
  const { data: categories } = useProductCategories(gender || null);
  const { data: subcategories } = useProductSubcategories(categoryId || undefined);
  const { colorsData } = useProductColors(user?.id);

  const availableColors = useMemo(() => colorsData?.availableColors || [], [colorsData]);

  // Step 1: Load products on mount
  useEffect(() => {
    fetchProducts().then((products) => {
      if (products.length > 0) setStep('select');
    });
  }, [fetchProducts]);

  // Auto-match colors when products are loaded
  const { unmatchedColors, unmatchedSizes, selectedProducts } = useMemo(() => {
    const selProds = nsProducts.filter((p) => selected.has(p.id));
    const allNsColors = new Set<string>();
    const allNsSizes = new Set<string>();

    for (const p of selProds) {
      const attrs = p.attributes.map((a) => a.toLowerCase());
      const colorIdx = attrs.findIndex((a) => a.includes('cor') || a.includes('color'));
      const sizeIdx = attrs.findIndex((a) => a.includes('tamanho') || a.includes('size') || a.includes('talle'));

      for (const v of p.variants) {
        if (colorIdx >= 0 && v.values[colorIdx]) allNsColors.add(v.values[colorIdx]);
        if (sizeIdx >= 0 && v.values[sizeIdx]) allNsSizes.add(v.values[sizeIdx]);
      }
    }

    // Auto-match colors
    const unmatched: string[] = [];
    const autoMapped: Record<string, ColorMapping> = { ...colorMappings };

    for (const nsColor of allNsColors) {
      if (autoMapped[nsColor]) continue;
      const lower = nsColor.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      let matched = false;

      for (const stdColor of availableColors) {
        const stdLower = stdColor.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const stdDisplayLower = (stdColor.displayName || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

        // Direct match
        if (lower === stdLower || lower === stdDisplayLower) {
          autoMapped[nsColor] = { modify_color_id: stdColor.id, hex: stdColor.hexCode };
          matched = true;
          break;
        }

        // Synonym match
        for (const [, synonyms] of Object.entries(COLOR_SYNONYMS)) {
          if (synonyms.some((s) => s === lower) && synonyms.some((s) => s === stdLower || s === stdDisplayLower)) {
            autoMapped[nsColor] = { modify_color_id: stdColor.id, hex: stdColor.hexCode };
            matched = true;
            break;
          }
        }
        if (matched) break;
      }

      if (!matched) unmatched.push(nsColor);
    }

    // Auto-match sizes
    const unmatchedSz: string[] = [];
    const autoSizes: Record<string, string> = { ...sizeMappings };

    for (const nsSize of allNsSizes) {
      if (autoSizes[nsSize]) continue;
      const lower = nsSize.toLowerCase().trim();
      const normalized = SIZE_NORMALIZATIONS[lower];
      if (normalized) {
        autoSizes[nsSize] = normalized;
      } else if (/^[A-Z]{1,3}$/.test(nsSize) || /^\d{2,3}$/.test(nsSize)) {
        autoSizes[nsSize] = nsSize; // Already standard (P, M, G, 36, 38, etc.)
      } else {
        unmatchedSz.push(nsSize);
      }
    }

    // Update state if auto-match found new mappings
    if (Object.keys(autoMapped).length !== Object.keys(colorMappings).length) {
      setColorMappings(autoMapped);
    }
    if (Object.keys(autoSizes).length !== Object.keys(sizeMappings).length) {
      setSizeMappings(autoSizes);
    }

    return {
      unmatchedColors: unmatched,
      unmatchedSizes: unmatchedSz,
      selectedProducts: selProds,
    };
  }, [nsProducts, selected, availableColors, colorMappings, sizeMappings]);

  // Filtered products for selection
  const filteredProducts = useMemo(() => {
    if (!searchTerm) return nsProducts;
    const lower = searchTerm.toLowerCase();
    return nsProducts.filter((p) => p.name.toLowerCase().includes(lower));
  }, [nsProducts, searchTerm]);

  const selectableProducts = filteredProducts.filter((p) => !p.already_imported);

  const toggleSelect = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selected.size === selectableProducts.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(selectableProducts.map((p) => p.id)));
    }
  };

  const handleImport = async () => {
    setStep('importing');
    const enrichment: ImportEnrichment = {
      gender,
      category_id: categoryId,
      subcategory_id: subcategoryId,
    };
    await importProducts(selectedProducts, enrichment, colorMappings, sizeMappings);
  };

  const canAdvanceFromEnrich = gender && categoryId && subcategoryId;
  const canAdvanceFromReview = unmatchedColors.length === 0 && unmatchedSizes.length === 0;

  // ---- RENDER ----

  if (step === 'loading') {
    return (
      <div className="ns-import-overlay">
        <div className="ns-import-modal">
          <div className="ns-import-header">
            <h2>Importar Produtos da Nuvemshop</h2>
            <button className="ns-import-close" onClick={onClose}>&times;</button>
          </div>
          <div className="ns-import-body ns-import-center">
            {isFetching ? (
              <>
                <div className="ns-import-spinner" />
                <p>Buscando produtos da sua loja Nuvemshop...</p>
                {nsProducts.length > 0 && (
                  <p className="ns-import-subtext">{nsProducts.length} produtos encontrados...</p>
                )}
              </>
            ) : fetchError ? (
              <>
                <p className="ns-import-error">{fetchError}</p>
                <button className="ns-import-btn ns-import-btn--primary" onClick={() => { fetchProducts().then((p) => p.length > 0 && setStep('select')); }}>
                  Tentar novamente
                </button>
              </>
            ) : (
              <p>Nenhum produto encontrado na sua loja Nuvemshop.</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (step === 'select') {
    return (
      <div className="ns-import-overlay">
        <div className="ns-import-modal">
          <div className="ns-import-header">
            <h2>Selecionar Produtos</h2>
            <button className="ns-import-close" onClick={onClose}>&times;</button>
          </div>
          <div className="ns-import-toolbar">
            <input
              type="text"
              placeholder="Buscar por nome..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="ns-import-search"
            />
            <button className="ns-import-btn ns-import-btn--outline" onClick={toggleAll}>
              {selected.size === selectableProducts.length ? 'Desmarcar todos' : 'Selecionar todos'}
            </button>
            <span className="ns-import-counter">
              {selected.size} de {selectableProducts.length} selecionados
            </span>
          </div>
          <div className="ns-import-body ns-import-products-list">
            {filteredProducts.map((p) => (
              <label
                key={p.id}
                className={`ns-import-product-row ${p.already_imported ? 'ns-import-product-row--disabled' : ''}`}
              >
                <input
                  type="checkbox"
                  checked={selected.has(p.id)}
                  disabled={p.already_imported}
                  onChange={() => toggleSelect(p.id)}
                />
                <div className="ns-import-product-img">
                  {p.images[0] ? (
                    <img src={p.images[0].src} alt={p.name} loading="lazy" />
                  ) : (
                    <div className="ns-import-product-img--placeholder">Sem foto</div>
                  )}
                </div>
                <div className="ns-import-product-info">
                  <span className="ns-import-product-name">{p.name}</span>
                  <span className="ns-import-product-meta">
                    R$ {parseFloat(p.price).toFixed(2)} &middot; {p.variants.length} variante{p.variants.length !== 1 ? 's' : ''} &middot; Estoque: {p.total_stock}
                  </span>
                </div>
                {p.already_imported && (
                  <span className="ns-import-badge">Ja importado</span>
                )}
              </label>
            ))}
          </div>
          <div className="ns-import-footer">
            <button className="ns-import-btn ns-import-btn--outline" onClick={onClose}>Cancelar</button>
            <button
              className="ns-import-btn ns-import-btn--primary"
              disabled={selected.size === 0}
              onClick={() => setStep('enrich')}
            >
              Continuar ({selected.size} produto{selected.size !== 1 ? 's' : ''})
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (step === 'enrich') {
    return (
      <div className="ns-import-overlay">
        <div className="ns-import-modal">
          <div className="ns-import-header">
            <h2>Preencher Dados Obrigatorios</h2>
            <button className="ns-import-close" onClick={onClose}>&times;</button>
          </div>
          <div className="ns-import-body">
            <p className="ns-import-subtext">
              Esses dados serao aplicados a todos os {selected.size} produtos selecionados.
            </p>

            <div className="ns-import-field">
              <label>Genero</label>
              <div className="ns-import-radio-group">
                {['FEMININO', 'MASCULINO', 'UNISEX'].map((g) => (
                  <label key={g} className={`ns-import-radio ${gender === g ? 'ns-import-radio--active' : ''}`}>
                    <input type="radio" name="gender" value={g} checked={gender === g} onChange={() => setGender(g)} />
                    {g === 'FEMININO' ? 'Feminino' : g === 'MASCULINO' ? 'Masculino' : 'Unisex'}
                  </label>
                ))}
              </div>
            </div>

            <div className="ns-import-field">
              <label>Categoria</label>
              <select
                value={categoryId}
                onChange={(e) => { setCategoryId(e.target.value); setSubcategoryId(''); }}
                className="ns-import-select"
              >
                <option value="">Selecione...</option>
                {(categories || []).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            {categoryId && (
              <div className="ns-import-field">
                <label>Subcategoria</label>
                <select
                  value={subcategoryId}
                  onChange={(e) => setSubcategoryId(e.target.value)}
                  className="ns-import-select"
                >
                  <option value="">Selecione...</option>
                  {(subcategories || []).map((s: { id: string; name: string }) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <div className="ns-import-footer">
            <button className="ns-import-btn ns-import-btn--outline" onClick={() => setStep('select')}>Voltar</button>
            <button
              className="ns-import-btn ns-import-btn--primary"
              disabled={!canAdvanceFromEnrich}
              onClick={() => setStep('review')}
            >
              Revisar Mapeamento
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (step === 'review') {
    const readyCount = selectedProducts.length - unmatchedColors.length;

    return (
      <div className="ns-import-overlay">
        <div className="ns-import-modal">
          <div className="ns-import-header">
            <h2>Revisar Mapeamento</h2>
            <button className="ns-import-close" onClick={onClose}>&times;</button>
          </div>
          <div className="ns-import-body">
            {readyCount > 0 && (
              <div className="ns-import-review-ok">
                {readyCount} produto{readyCount !== 1 ? 's' : ''} pronto{readyCount !== 1 ? 's' : ''} para importacao
              </div>
            )}

            {unmatchedColors.length > 0 && (
              <div className="ns-import-review-section">
                <h3>Cores sem correspondencia</h3>
                <p className="ns-import-subtext">Selecione a cor equivalente na Modify para cada cor da Nuvemshop.</p>
                {unmatchedColors.map((nsColor) => (
                  <div key={nsColor} className="ns-import-mapping-row">
                    <span className="ns-import-mapping-label">{nsColor}</span>
                    <select
                      className="ns-import-select"
                      value={colorMappings[nsColor]?.modify_color_id || ''}
                      onChange={(e) => {
                        const stdColor = availableColors.find((c) => c.id === e.target.value);
                        if (stdColor) {
                          setColorMappings((prev) => ({
                            ...prev,
                            [nsColor]: { modify_color_id: stdColor.id, hex: stdColor.hexCode },
                          }));
                        }
                      }}
                    >
                      <option value="">Selecione uma cor...</option>
                      {availableColors.map((c) => (
                        <option key={c.id} value={c.id}>{c.displayName || c.name}</option>
                      ))}
                    </select>
                    {colorMappings[nsColor] && (
                      <span
                        className="ns-import-color-swatch"
                        style={{ backgroundColor: colorMappings[nsColor].hex }}
                      />
                    )}
                  </div>
                ))}
              </div>
            )}

            {unmatchedSizes.length > 0 && (
              <div className="ns-import-review-section">
                <h3>Tamanhos sem correspondencia</h3>
                <p className="ns-import-subtext">Informe o tamanho equivalente para cada tamanho da Nuvemshop.</p>
                {unmatchedSizes.map((nsSize) => (
                  <div key={nsSize} className="ns-import-mapping-row">
                    <span className="ns-import-mapping-label">{nsSize}</span>
                    <input
                      type="text"
                      className="ns-import-input"
                      placeholder="Ex: P, M, G, 38..."
                      value={sizeMappings[nsSize] || ''}
                      onChange={(e) => {
                        setSizeMappings((prev) => ({ ...prev, [nsSize]: e.target.value }));
                      }}
                    />
                  </div>
                ))}
              </div>
            )}

            {unmatchedColors.length === 0 && unmatchedSizes.length === 0 && (
              <div className="ns-import-review-ok">
                Todas as cores e tamanhos foram mapeados automaticamente!
              </div>
            )}
          </div>
          <div className="ns-import-footer">
            <button className="ns-import-btn ns-import-btn--outline" onClick={() => setStep('enrich')}>Voltar</button>
            <button
              className="ns-import-btn ns-import-btn--primary"
              disabled={!canAdvanceFromReview}
              onClick={handleImport}
            >
              Importar {selected.size} produto{selected.size !== 1 ? 's' : ''}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Step 5: Importing / Results
  return (
    <div className="ns-import-overlay">
      <div className="ns-import-modal">
        <div className="ns-import-header">
          <h2>{importResults ? 'Importacao Concluida' : 'Importando Produtos'}</h2>
        </div>
        <div className="ns-import-body ns-import-center">
          {isImporting ? (
            <>
              <div className="ns-import-spinner" />
              <p>Importando produto {importProgress.current} de {importProgress.total}...</p>
              <div className="ns-import-progress-bar">
                <div
                  className="ns-import-progress-fill"
                  style={{ width: `${importProgress.total > 0 ? (importProgress.current / importProgress.total) * 100 : 0}%` }}
                />
              </div>
            </>
          ) : importResults ? (
            <>
              {importResults.imported.length > 0 && (
                <div className="ns-import-result ns-import-result--success">
                  {importResults.imported.length} produto{importResults.imported.length !== 1 ? 's' : ''} publicado{importResults.imported.length !== 1 ? 's' : ''}
                </div>
              )}
              {importResults.drafts.length > 0 && (
                <div className="ns-import-result ns-import-result--warning">
                  {importResults.drafts.length} produto{importResults.drafts.length !== 1 ? 's' : ''} como rascunho
                  <ul>
                    {importResults.drafts.map((d) => (
                      <li key={d.nuvemshop_id}>{d.reason}</li>
                    ))}
                  </ul>
                </div>
              )}
              {importResults.errors.length > 0 && (
                <div className="ns-import-result ns-import-result--error">
                  {importResults.errors.length} produto{importResults.errors.length !== 1 ? 's' : ''} com erro
                  <ul>
                    {importResults.errors.map((e) => (
                      <li key={e.nuvemshop_id}>{e.error}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="ns-import-footer">
                <button className="ns-import-btn ns-import-btn--primary" onClick={onClose}>
                  Fechar
                </button>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};
