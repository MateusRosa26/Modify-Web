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

import { useQualitySystem } from '@hooks/quality/useQualitySystem';
import type { QualityParameter } from '@/types/product/quality-system.types';
import { groupFabricsByType, getFabricTypeCategory, FABRIC_TYPE_ORDER } from '@utils/fabric-type-mapping';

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

type Step = 'loading' | 'select' | 'enrich' | 'review' | 'quality' | 'importing';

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

  // Quality state
  const [showAllFabrics, setShowAllFabrics] = useState(false);
  const [showAllSections, setShowAllSections] = useState<Record<string, boolean>>({
    finishing: false,
    performance: false,
    construction: false,
  });

  // Hooks for categories and colors
  const { data: categories } = useProductCategories(gender || null);
  const { data: subcategories } = useProductSubcategories(categoryId || undefined);
  const { colorsData } = useProductColors(user?.id);

  const availableColors = useMemo(() => colorsData?.availableColors || [], [colorsData]);

  // Resolve subcategoryName from subcategoryId for the quality system
  const subcategoryName = useMemo(() => {
    if (!subcategoryId || !subcategories) return null;
    const sub = (subcategories as Array<{ id: string; name: string }>).find(s => s.id === subcategoryId);
    return sub?.name || null;
  }, [subcategoryId, subcategories]);

  // Quality system hook
  const qualitySystem = useQualitySystem({
    categoryId: categoryId || null,
    subcategoryName,
    initialSelection: null,
  });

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
    const finalQuality = hasQualitySelection ? qualitySystem.selection : null;
    await importProducts(selectedProducts, enrichment, colorMappings, sizeMappings, finalQuality);
  };

  const canAdvanceFromEnrich = gender && categoryId && subcategoryId;
  const canAdvanceFromReview = unmatchedColors.length === 0 && unmatchedSizes.length === 0;

  // Quality: determine if any selection was made
  const hasQualitySelection = qualitySystem.selection.fabricId !== null ||
    qualitySystem.selection.finishingIds.length > 0 ||
    qualitySystem.selection.performanceIds.length > 0 ||
    qualitySystem.selection.constructionIds.length > 0;

  const qualityCalculation = qualitySystem.calculateQualityPoints();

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
              onClick={() => setStep('quality')}
            >
              Continuar
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Quality step helper: render a parameter section (finishing/performance/construction)
  const renderParamSection = (
    type: 'finishing' | 'performance' | 'construction',
    title: string,
    icon: string,
  ) => {
    const qData = qualitySystem.qualitySystemData;
    if (!qData) return null;

    const shortlistKey = `category${type.charAt(0).toUpperCase() + type.slice(1)}Shortlist` as
      'categoryFinishingShortlist' | 'categoryPerformanceShortlist' | 'categoryConstructionShortlist';
    const shortlist: QualityParameter[] = (qData[shortlistKey] as QualityParameter[]) || [];
    const allOptions: QualityParameter[] = qData[type] || [];
    const showingAll = showAllSections[type] || false;
    const options = showingAll ? allOptions : (shortlist.length > 0 ? shortlist : allOptions);

    const selectionKey = `${type}Ids` as 'finishingIds' | 'performanceIds' | 'constructionIds';
    const selectedIds = qualitySystem.selection[selectionKey];

    const toggleParam = (paramId: string) => {
      const isSelected = selectedIds.includes(paramId);
      const newIds = isSelected
        ? selectedIds.filter(id => id !== paramId)
        : [...selectedIds, paramId];

      // Validate for performance mutual exclusion
      if (type === 'performance' && !isSelected) {
        const validation = qualitySystem.validatePerformanceSelection(newIds);
        if (!validation.isValid) return; // Block selection
      }

      qualitySystem.setSelection(prev => ({
        ...prev,
        [selectionKey]: newIds,
      }));
    };

    return (
      <div className="ns-quality-section">
        <div className="ns-quality-section-header">
          <img src={icon} alt="" className="ns-quality-section-icon" />
          <h3>{title}</h3>
        </div>
        {shortlist.length > 0 && allOptions.length > shortlist.length && (
          <button
            className="ns-quality-toggle-btn"
            onClick={() => setShowAllSections(prev => ({ ...prev, [type]: !showingAll }))}
          >
            {showingAll ? 'Mostrar recomendados' : `Mostrar todos (${allOptions.length})`}
          </button>
        )}
        <div className="ns-quality-checkboxes">
          {options.map(param => (
            <label key={param.id} className={`ns-quality-checkbox ${selectedIds.includes(param.id) ? 'ns-quality-checkbox--active' : ''}`}>
              <input
                type="checkbox"
                checked={selectedIds.includes(param.id)}
                onChange={() => toggleParam(param.id)}
              />
              <div className="ns-quality-checkbox-content">
                <span className="ns-quality-checkbox-name">{param.display_name}</span>
                {param.description && (
                  <span className="ns-quality-checkbox-desc">{param.description}</span>
                )}
                <span className="ns-quality-checkbox-points">+{param.points} pt{param.points !== 1 ? 's' : ''}</span>
              </div>
            </label>
          ))}
        </div>
        {type === 'performance' && (() => {
          const validation = qualitySystem.validatePerformanceSelection(selectedIds);
          return !validation.isValid ? (
            <p className="ns-quality-validation-error">{validation.error}</p>
          ) : null;
        })()}
      </div>
    );
  };

  // Fabric type icon helper
  const getFabricTypeIcon = (fabricTypeCategory: string): string => {
    switch (fabricTypeCategory) {
      case 'Natural - Vegetal': return TecidoNaturalVegetalIcon;
      case 'Natural - Animal': return TecidoNaturalAnimalIcon;
      case 'Celulose Regenerada': return CeluloseRegeneradaIcon;
      case 'Sintéticos': return MaterialSinteticoIcon;
      default: return TecidoNaturalVegetalIcon;
    }
  };

  if (step === 'quality') {
    const qData = qualitySystem.qualitySystemData;
    const grammageRule = qualitySystem.getGrammageRuleBySubcategory(subcategoryName);
    const selectedFabric = qualitySystem.selection.fabricId
      ? qualitySystem.getFabricById(qualitySystem.selection.fabricId)
      : null;

    // Fabric options: shortlist or all
    const fabricShortlist = qData?.categoryFabricShortlist || [];
    const allFabrics = qData?.fabrics || [];
    const fabricOptions = showAllFabrics ? allFabrics : (fabricShortlist.length > 0 ? fabricShortlist : allFabrics);
    const groupedFabrics = groupFabricsByType(fabricOptions);

    return (
      <div className="ns-import-overlay">
        <div className="ns-import-modal ns-import-modal--wide">
          <div className="ns-import-header">
            <h2>Qualidade dos Produtos</h2>
            <button className="ns-import-close" onClick={onClose}>&times;</button>
          </div>
          <div className="ns-import-body">
            <p className="ns-import-subtext">
              Defina a qualidade para os {selected.size} produto{selected.size !== 1 ? 's' : ''} selecionados. Este passo e opcional.
            </p>

            {qualitySystem.isLoading ? (
              <div className="ns-import-center">
                <div className="ns-import-spinner" />
                <p>Carregando dados de qualidade...</p>
              </div>
            ) : (
              <>
                {/* Fabric selection */}
                <div className="ns-quality-section">
                  <div className="ns-quality-section-header">
                    <img src={SelecaoTecidoIcon} alt="" className="ns-quality-section-icon" />
                    <h3>Selecao do Tecido</h3>
                  </div>
                  {fabricShortlist.length > 0 && allFabrics.length > fabricShortlist.length && (
                    <button
                      className="ns-quality-toggle-btn"
                      onClick={() => setShowAllFabrics(!showAllFabrics)}
                    >
                      {showAllFabrics ? 'Mostrar recomendados' : `Mostrar todos (${allFabrics.length})`}
                    </button>
                  )}
                  <select
                    className="ns-import-select ns-quality-fabric-select"
                    value={qualitySystem.selection.fabricId || ''}
                    onChange={(e) => {
                      qualitySystem.setSelection(prev => ({
                        ...prev,
                        fabricId: e.target.value || null,
                      }));
                    }}
                  >
                    <option value="">Selecione um tecido...</option>
                    {FABRIC_TYPE_ORDER.map(typeCategory => {
                      const fabrics = groupedFabrics[typeCategory];
                      if (!fabrics || fabrics.length === 0) return null;
                      return (
                        <optgroup key={typeCategory} label={typeCategory}>
                          {fabrics.map(fabric => (
                            <option key={fabric.id} value={fabric.id}>
                              {fabric.display_name} — {fabric.quality_level_name || ''}
                            </option>
                          ))}
                        </optgroup>
                      );
                    })}
                  </select>

                  {selectedFabric && (
                    <div className="ns-quality-fabric-info">
                      <img
                        src={getFabricTypeIcon(getFabricTypeCategory(selectedFabric))}
                        alt=""
                        className="ns-quality-fabric-type-icon"
                      />
                      <div>
                        <strong>{selectedFabric.display_name}</strong>
                        {selectedFabric.description && <p>{selectedFabric.description}</p>}
                        <span className="ns-quality-fabric-level">
                          Nivel base: {selectedFabric.quality_level_name}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Finishing */}
                {renderParamSection('finishing', 'Acabamento', AcabamentoIcon)}

                {/* Performance */}
                {renderParamSection('performance', 'Performance', PerformanceIcon)}

                {/* Construction */}
                {renderParamSection('construction', 'Confeccao', ConfeccaoIcon)}

                {/* Grammage */}
                {grammageRule && (
                  <div className="ns-quality-section">
                    <div className="ns-quality-section-header">
                      <img src={BalancaIcon} alt="" className="ns-quality-section-icon" />
                      <h3>Gramatura</h3>
                    </div>
                    <p className="ns-quality-grammage-hint">
                      {grammageRule.display_name} — minimo {grammageRule.min_weight} {grammageRule.weight_unit} para +{grammageRule.points} pt
                    </p>
                    <div className="ns-quality-grammage-inputs">
                      <input
                        type="number"
                        className="ns-import-input ns-quality-grammage-weight"
                        placeholder="Peso"
                        min={0}
                        value={qualitySystem.selection.grammageWeight ?? ''}
                        onChange={(e) => {
                          const val = e.target.value ? parseFloat(e.target.value) : undefined;
                          qualitySystem.setSelection(prev => ({
                            ...prev,
                            grammageWeight: val,
                          }));
                        }}
                      />
                      <select
                        className="ns-import-select ns-quality-grammage-unit"
                        value={qualitySystem.selection.grammageUnit || 'GSM'}
                        onChange={(e) => {
                          qualitySystem.setSelection(prev => ({
                            ...prev,
                            grammageUnit: e.target.value as 'GSM' | 'OZ',
                          }));
                        }}
                      >
                        <option value="GSM">GSM</option>
                        <option value="OZ">OZ</option>
                      </select>
                    </div>
                  </div>
                )}

                {/* Quality level result */}
                {qualityCalculation && (
                  <div className="ns-quality-result">
                    <div className="ns-quality-result-level">
                      <span className="ns-quality-result-label">Nivel de qualidade:</span>
                      <strong className="ns-quality-result-value">{qualityCalculation.finalLevelName}</strong>
                    </div>
                    <div className="ns-quality-result-points">
                      <span>Pontos totais: {qualityCalculation.totalPoints.toFixed(1)}</span>
                      {qualityCalculation.baseLevelName !== qualityCalculation.finalLevelName && (
                        <span className="ns-quality-result-upgrade">
                          (base: {qualityCalculation.baseLevelName})
                        </span>
                      )}
                    </div>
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
