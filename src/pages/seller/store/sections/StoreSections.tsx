import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useStoreSections } from '@hooks/store/use-store-sections';
import { useSectionProducts } from '@hooks/store/use-section-products';
import { supabase } from '@lib/supabase';
import { useAuth } from '@contexts/AuthContext';
import { formatCurrency } from '@utils/formatters';
import { useQueryClient, useQuery } from '@tanstack/react-query';
import { useProductCategories } from '@hooks/product/use-product-categories';
import { FiPlus, FiX, FiMove, FiChevronDown, FiChevronUp, FiEye, FiEyeOff, FiCheck, FiSquare, FiArrowLeft } from 'react-icons/fi';
import EditarIcon from '@assets/Icons/Icones Principais/Editar.svg?url';
import LixeiraIcon from '@assets/Icons/Icones Principais/Lixeira.svg?url';
import PriceTagIcon from '@assets/Icons/Icones Principais/Price tag.svg?url';
import './StoreSections.css';

// Componente para filtro de categoria (seleção múltipla)
interface ProductCategoryFilterProps {
  selectedCategories: string[];
  onToggleCategory: (categoryId: string) => void;
  showDropdown: boolean;
  onToggleDropdown: () => void;
  genderFilter?: string;
}

const ProductCategoryFilter: React.FC<ProductCategoryFilterProps> = ({
  selectedCategories,
  onToggleCategory,
  showDropdown,
  onToggleDropdown,
  genderFilter,
}) => {
  const { data: categories = [], isLoading } = useProductCategories(genderFilter || undefined);

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <button
        className="filter-select"
        onClick={(e) => {
          e.stopPropagation();
          onToggleDropdown();
        }}
        style={{ cursor: 'pointer', textAlign: 'left', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'relative', width: '100%' }}
        disabled={isLoading}
      >
        <span>{selectedCategories.length > 0 ? `${selectedCategories.length} selecionada(s)` : 'Todas as categorias'}</span>
        <svg style={{ position: 'absolute', right: '0.75rem', pointerEvents: 'none' }} width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path d="M2 4L6 8L10 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </button>
      {showDropdown && (
        <div className="multi-select-dropdown" style={{ position: 'absolute', top: '100%', left: 0, zIndex: 1000, background: '#fff', border: '1px solid #d1d5db', borderRadius: '6px', marginTop: '4px', minWidth: '250px', maxHeight: '400px', overflowY: 'auto', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
          {categories.length > 0 ? (
            categories.map((category) => (
              <label
                key={category.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '8px 12px',
                  cursor: 'pointer',
                  transition: 'background 0.2s'
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = '#f9fafb'}
                onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
              >
                <input
                  type="checkbox"
                  checked={selectedCategories.includes(category.id)}
                  onChange={() => onToggleCategory(category.id)}
                  style={{ marginRight: '8px' }}
                />
                <span style={{ fontSize: '14px', color: '#374151' }}>{category.name}</span>
              </label>
            ))
          ) : (
            <div style={{ padding: '16px', textAlign: 'center', color: '#9ca3af', fontSize: '14px' }}>
              Nenhuma categoria disponível
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// Componente para filtro de subcategoria
interface ProductSubcategoryFilterProps {
  selectedCategories: string[];
  selectedSubcategories: string[];
  onToggleSubcategory: (subcategoryId: string) => void;
  showDropdown: boolean;
  onToggleDropdown: () => void;
}

const ProductSubcategoryFilter: React.FC<ProductSubcategoryFilterProps> = ({
  selectedCategories,
  selectedSubcategories,
  onToggleSubcategory,
  showDropdown,
  onToggleDropdown,
}) => {
  // Buscar subcategorias de múltiplas categorias
  const { data: allSubcategories = [] } = useQuery({
    queryKey: ['subcategories-multiple', selectedCategories],
    queryFn: async () => {
      if (selectedCategories.length === 0) return [];

      const { data, error } = await supabase
        .from('product_subcategories')
        .select('*')
        .in('category_id', selectedCategories)
        .eq('is_active', true)
        .order('sort_order', { ascending: true });

      if (error) {
        console.error('Erro ao carregar subcategorias:', error);
        throw error;
      }

      return data || [];
    },
    enabled: selectedCategories.length > 0,
    staleTime: 5 * 60 * 1000,
  });

  // Buscar categorias para agrupar subcategorias
  const { data: allCategories = [] } = useProductCategories();

  // Agrupar subcategorias por categoria
  const subcategoriesByCategory = React.useMemo(() => {
    if (selectedCategories.length === 0) return [];
    
    return selectedCategories.map(categoryId => {
      const category = allCategories.find(cat => cat.id === categoryId);
      const subcategories = allSubcategories.filter(sub => sub.category_id === categoryId);
      
      return {
        categoryId,
        categoryName: category?.name || 'Categoria',
        subcategories
      };
    }).filter(group => group.subcategories.length > 0);
  }, [selectedCategories, allCategories, allSubcategories]);

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <button
        className="filter-select"
        onClick={(e) => {
          e.stopPropagation();
          onToggleDropdown();
        }}
        style={{ cursor: 'pointer', textAlign: 'left', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'relative', width: '100%' }}
        disabled={selectedCategories.length === 0}
      >
        <span>{selectedSubcategories.length > 0 ? `${selectedSubcategories.length} selecionada(s)` : 'Todas as subcategorias'}</span>
        <svg style={{ position: 'absolute', right: '0.75rem', pointerEvents: 'none' }} width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path d="M2 4L6 8L10 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </button>
      {showDropdown && selectedCategories.length > 0 && (
        <div className="multi-select-dropdown" style={{ position: 'absolute', top: '100%', left: 0, zIndex: 1000, background: '#fff', border: '1px solid #d1d5db', borderRadius: '6px', marginTop: '4px', minWidth: '250px', maxHeight: '400px', overflowY: 'auto', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
          {subcategoriesByCategory.length > 0 ? (
            subcategoriesByCategory.map((group, groupIndex) => (
              <div key={group.categoryId}>
                {/* Header da Categoria */}
                <div style={{ 
                  padding: '8px 12px', 
                  background: '#f9fafb', 
                  borderTop: groupIndex > 0 ? '1px solid #e5e7eb' : 'none',
                  position: 'sticky',
                  top: 0,
                  zIndex: 1
                }}>
                  <span style={{ fontSize: '13px', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    {group.categoryName}
                  </span>
                </div>
                
                {/* Subcategorias */}
                {group.subcategories.map(subcategory => (
                  <label
                    key={subcategory.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      padding: '8px 12px 8px 24px',
                      cursor: 'pointer',
                      transition: 'background 0.2s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = '#f9fafb'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                  >
                    <input
                      type="checkbox"
                      checked={selectedSubcategories.includes(subcategory.id)}
                      onChange={() => onToggleSubcategory(subcategory.id)}
                      style={{ marginRight: '8px' }}
                    />
                    <span style={{ fontSize: '14px', color: '#374151' }}>{subcategory.name}</span>
                  </label>
                ))}
              </div>
            ))
          ) : (
            <div style={{ padding: '16px', textAlign: 'center', color: '#9ca3af', fontSize: '14px' }}>
              {selectedCategories.length === 0 
                ? 'Selecione uma categoria primeiro' 
                : 'Nenhuma subcategoria disponível'}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// Componente para item de produto ordenável
interface SortableProductItemProps {
  product: {
    id: string;
    product_id: string;
    product?: {
      id: string;
      name: string;
      price: number;
      sale_price: number | null;
      status?: string;
      product_images?: Array<{
        id: string;
        image: string;
        is_primary: boolean;
      }>;
    };
  };
  sectionType: 'AUTO' | 'MANUAL' | 'FILTER';
  sectionId?: string;
  onRemove: (productId: string) => void;
  onMove: (productId: string, productName: string) => void;
  onToggleProductStatus?: (productId: string, currentStatus: string, sectionId?: string) => void;
  onUpdatePrice?: (productId: string, price: number, salePrice: number | null) => Promise<void>;
}

const SortableProductItem: React.FC<SortableProductItemProps> = ({
  product,
  sectionType: _sectionType,
  sectionId,
  onRemove,
  onMove: _onMove,
  onToggleProductStatus,
  onUpdatePrice,
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: product.product_id });

  const [priceValue, setPriceValue] = useState<string>('');
  const [salePriceValue, setSalePriceValue] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const priceInputRef = useRef<HTMLInputElement>(null);
  const salePriceInputRef = useRef<HTMLInputElement>(null);

  const formatToTwoDecimals = (value: number): string => {
    return value.toFixed(2).replace('.', ',');
  };

  useEffect(() => {
    if (product.product) {
      setPriceValue(formatToTwoDecimals(product.product.price));
      setSalePriceValue(product.product.sale_price ? formatToTwoDecimals(product.product.sale_price) : '');
    }
  }, [product.product?.price, product.product?.sale_price]);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const isProductActive = product.product?.status === 'ACTIVE';

  const handlePriceBlur = async () => {
    if (!onUpdatePrice || !product.product) return;

    const priceNum = parseFloat(priceValue.replace(',', '.'));
    const salePriceNum = salePriceValue ? parseFloat(salePriceValue.replace(',', '.')) : null;

    // Validar valores
    if (isNaN(priceNum) || priceNum <= 0) {
      setPriceValue(formatToTwoDecimals(product.product.price));
      return;
    }

    if (salePriceNum !== null && (isNaN(salePriceNum) || salePriceNum <= 0 || salePriceNum >= priceNum)) {
      setSalePriceValue(product.product.sale_price ? formatToTwoDecimals(product.product.sale_price) : '');
      return;
    }

    // Verificar se houve mudança
    const priceChanged = priceNum !== product.product.price;
    const salePriceChanged = salePriceNum !== (product.product.sale_price || null);

    if (priceChanged || salePriceChanged) {
      setIsSaving(true);
      try {
        await onUpdatePrice(product.product_id, priceNum, salePriceNum);
      } catch (error) {
        // Reverter valores em caso de erro
        setPriceValue(formatToTwoDecimals(product.product.price));
        setSalePriceValue(product.product.sale_price ? formatToTwoDecimals(product.product.sale_price) : '');
      } finally {
        setIsSaving(false);
      }
    } else {
      // Garantir que os valores sempre tenham 2 casas decimais mesmo sem mudança
      setPriceValue(formatToTwoDecimals(priceNum));
      if (salePriceNum !== null) {
        setSalePriceValue(formatToTwoDecimals(salePriceNum));
      }
    }
  };

  const handlePriceKeyDown = async (e: React.KeyboardEvent<HTMLInputElement>, field: 'price' | 'salePrice') => {
    if (e.key === 'Enter') {
      e.preventDefault();
      await handlePriceBlur();
      // Mover foco para o próximo campo ou sair
      if (field === 'price' && salePriceInputRef.current) {
        salePriceInputRef.current.focus();
      } else {
        (e.currentTarget as HTMLInputElement).blur();
      }
    } else if (e.key === 'Escape') {
      // Reverter valores
      if (product.product) {
        setPriceValue(formatToTwoDecimals(product.product.price));
        setSalePriceValue(product.product.sale_price ? formatToTwoDecimals(product.product.sale_price) : '');
      }
      (e.currentTarget as HTMLInputElement).blur();
    }
  };

  const formatCurrencyInput = (value: string): string => {
    // Remove tudo exceto números e vírgula
    const cleaned = value.replace(/[^\d,]/g, '');
    // Garante apenas uma vírgula
    const parts = cleaned.split(',');
    if (parts.length > 2) {
      return parts[0] + ',' + parts.slice(1).join('');
    }
    return cleaned;
  };

  const handlePriceChange = (value: string, field: 'price' | 'salePrice') => {
    const formatted = formatCurrencyInput(value);
    if (field === 'price') {
      setPriceValue(formatted);
    } else {
      setSalePriceValue(formatted);
    }
  };

  const handlePriceBlurWithFormat = async (field: 'price' | 'salePrice') => {
    // Formatar para 2 casas decimais antes de processar
    const currentValue = field === 'price' ? priceValue : salePriceValue;
    if (currentValue) {
      const numValue = parseFloat(currentValue.replace(',', '.'));
      if (!isNaN(numValue)) {
        const formatted = formatToTwoDecimals(numValue);
        if (field === 'price') {
          setPriceValue(formatted);
        } else {
          setSalePriceValue(formatted);
        }
      }
    }
    await handlePriceBlur();
  };

  // Verificar se há desconto preenchido
  const hasDiscountValue = salePriceValue && salePriceValue.trim() !== '' && 
    !isNaN(parseFloat(salePriceValue.replace(',', '.'))) &&
    parseFloat(salePriceValue.replace(',', '.')) > 0;

  // Verificar se o desconto está vazio ou é zero
  const isDiscountEmpty = !salePriceValue || salePriceValue.trim() === '' || 
    salePriceValue === '0,00' || salePriceValue === '0' ||
    (parseFloat(salePriceValue.replace(',', '.')) === 0);

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`product-item-inline ${isDragging ? 'dragging' : ''}`}
    >
      <button
        className="drag-handle product-drag-handle"
        {...attributes}
        {...listeners}
        aria-label="Arrastar para reordenar"
        title="Arrastar para reordenar"
      >
        <FiMove />
      </button>
      <div className="product-image">
        {(() => {
          const primaryImage = product.product?.product_images?.find((img: any) => img.is_primary);
          const imageUrl = primaryImage?.image;
          
          return imageUrl ? (
            <img
              src={imageUrl}
              alt={product.product?.name || 'Produto'}
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          ) : (
            <div className="no-image">Sem imagem</div>
          );
        })()}
      </div>
      <div className="product-name">
        {product.product?.name || 'Produto'}
      </div>
      <div className="product-right-content">
        <div className="product-prices-editable">
          <div className="price-edit-container">
            <div className="price-input-group">
              <label>De:</label>
              <div className={`price-input-wrapper ${hasDiscountValue ? 'has-strikethrough' : ''}`}>
                <span className="price-currency">R$</span>
                <input
                  ref={priceInputRef}
                  type="text"
                  value={priceValue}
                  onChange={(e) => handlePriceChange(e.target.value, 'price')}
                  onBlur={() => handlePriceBlurWithFormat('price')}
                  onKeyDown={(e) => handlePriceKeyDown(e, 'price')}
                  className={`price-input ${hasDiscountValue ? 'price-input-strikethrough' : ''}`}
                  disabled={isSaving || isDragging}
                  placeholder="0,00"
                  title="Clique para editar o preço"
                />
              </div>
            </div>
            <div className="price-input-group">
              <label>Por:</label>
              <div className={`price-input-wrapper ${isDiscountEmpty ? 'has-empty-discount' : 'has-discount'}`}>
                <span className="price-currency">R$</span>
                <input
                  ref={salePriceInputRef}
                  type="text"
                  value={salePriceValue}
                  onChange={(e) => handlePriceChange(e.target.value, 'salePrice')}
                  onBlur={() => handlePriceBlurWithFormat('salePrice')}
                  onKeyDown={(e) => handlePriceKeyDown(e, 'salePrice')}
                  className={`price-input ${isDiscountEmpty ? 'price-input-empty-discount' : 'price-input-discount'} ${hasDiscountValue ? 'has-price-tag' : ''}`}
                  disabled={isSaving || isDragging}
                  placeholder="0,00"
                  title="Clique para editar o desconto"
                />
                {hasDiscountValue && (
                  <img 
                    src={PriceTagIcon} 
                    alt="Desconto" 
                    className="price-tag-icon"
                    title="Produto com desconto"
                  />
                )}
              </div>
            </div>
          </div>
        </div>
        <div className="product-actions">
          <button
            className="btn-icon"
            onClick={() => onToggleProductStatus?.(product.product_id, product.product?.status || 'ACTIVE', sectionId)}
            title={isProductActive ? 'Desativar produto' : 'Ativar produto'}
          >
            {isProductActive ? <FiEye /> : <FiEyeOff />}
          </button>
          <button
            className="btn-icon btn-delete-product"
            onClick={() => onRemove(product.product_id)}
            title="Remover produto da seção"
          >
            <img src={LixeiraIcon} alt="Remover" />
          </button>
        </div>
      </div>
    </div>
  );
};

// Componente para seção com produtos embaixo
interface SectionWithProductsProps {
  section: {
    id: string;
    name: string;
    section_type: 'AUTO' | 'MANUAL' | 'FILTER';
    product_count?: number;
    is_active: boolean;
  };
  isExpanded: boolean;
  onToggleExpand: (id: string) => void;
  onToggleVisibility: (id: string, currentStatus: boolean) => void;
  onDelete: (id: string) => void;
  isDeleting: boolean;
  onRemoveProduct: (sectionId: string, productId: string) => void;
  onMoveProduct: (sectionId: string, productId: string, productName: string) => void;
  sensors: any;
  onProductDragEnd?: (sectionId: string, oldIndex: number, newIndex: number) => void;
  onUpdateSectionName?: (id: string, name: string) => Promise<void>;
  isEditingTitle?: string | null;
  onStartEditingTitle?: (id: string) => void;
  onCancelEditingTitle?: () => void;
  onToggleProductStatus?: (productId: string, currentStatus: string, sectionId?: string) => void;
  onUpdateProductPrice?: (productId: string, price: number, salePrice: number | null) => Promise<void>;
  onAddProducts?: (sectionId: string) => void;
}

const SectionWithProducts: React.FC<SectionWithProductsProps> = ({
  section,
  isExpanded,
  onToggleExpand,
  onToggleVisibility,
  onDelete,
  isDeleting,
  onRemoveProduct,
  onMoveProduct,
  sensors,
  onUpdateSectionName,
  isEditingTitle,
  onStartEditingTitle,
  onCancelEditingTitle,
  onToggleProductStatus,
  onUpdateProductPrice,
  onAddProducts,
}) => {
  const [editingName, setEditingName] = useState(section.name);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditingTitle === section.id && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditingTitle, section.id]);

  useEffect(() => {
    setEditingName(section.name);
  }, [section.name]);

  const handleNameBlur = async () => {
    if (isEditingTitle === section.id && onUpdateSectionName) {
      const trimmedName = editingName.trim();
      if (trimmedName && trimmedName !== section.name) {
        await onUpdateSectionName(section.id, trimmedName);
      } else if (!trimmedName) {
        setEditingName(section.name);
      }
      onCancelEditingTitle?.();
    }
  };

  const handleNameKeyDown = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      await handleNameBlur();
    } else if (e.key === 'Escape') {
      setEditingName(section.name);
      onCancelEditingTitle?.();
    }
  };
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: section.id });

  const { products: sectionProducts, isLoading: isLoadingProducts, updateProductOrder } = useSectionProducts(isExpanded ? section.id : null);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const handleProductDragEnd = async (event: any) => {
    const { active, over } = event;

    if (!over || active.id === over.id) {
      return;
    }

    if (!sectionProducts || sectionProducts.length === 0) return;

    const oldIndex = sectionProducts.findIndex((product) => product.product_id === active.id);
    const newIndex = sectionProducts.findIndex((product) => product.product_id === over.id);

    if (oldIndex === -1 || newIndex === -1) {
      return;
    }

    const newOrder = arrayMove(sectionProducts, oldIndex, newIndex);
    const productIds = newOrder.map((sp) => sp.product_id);

    try {
      await updateProductOrder(productIds);
    } catch (error: any) {
      console.error('Erro ao atualizar ordem:', error);
    }
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`section-row ${isDragging ? 'dragging' : ''}`}
    >
      <div className="section-row-header">
        <div className="section-title-row">
          <button
            className="drag-handle"
            {...attributes}
            {...listeners}
            aria-label="Arrastar para reordenar"
            title="Arrastar para reordenar"
          >
            <FiMove />
          </button>
          {isEditingTitle === section.id ? (
            <input
              ref={inputRef}
              type="text"
              value={editingName}
              onChange={(e) => setEditingName(e.target.value)}
              onBlur={handleNameBlur}
              onKeyDown={handleNameKeyDown}
              className="section-title-input"
            />
          ) : (
            <div className="section-title-wrapper">
              <h3
                onClick={() => onStartEditingTitle?.(section.id)}
                className="section-title-editable"
                title="Clique para editar"
              >
                {section.name}
              </h3>
              <span
                className={`section-type-badge ${section.section_type === 'AUTO' ? 'badge-auto' : 'badge-custom'}`}
                title={section.section_type === 'AUTO' ? 'Seção gerada automaticamente por categoria' : 'Seção criada manualmente'}
              >
                {section.section_type === 'AUTO' ? 'Padrão' : 'Custom'}
              </span>
            </div>
          )}
        </div>
        <div className="section-actions">
          <button
            className="btn-icon"
            onClick={() => onAddProducts?.(section.id)}
            title="Adicionar produtos à seção"
          >
            <FiPlus />
          </button>
          <button
            className="btn-icon"
            onClick={() => onToggleVisibility(section.id, section.is_active)}
            title={section.is_active ? 'Ocultar' : 'Mostrar'}
          >
            {section.is_active ? <FiEye /> : <FiEyeOff />}
          </button>
          <button
            className="btn-icon btn-delete-section"
            onClick={() => onDelete(section.id)}
            disabled={isDeleting}
            title="Excluir seção"
          >
            <img src={LixeiraIcon} alt="Excluir" />
          </button>
          <button
            className="btn-icon btn-expand"
            onClick={() => onToggleExpand(section.id)}
            title={isExpanded ? 'Recolher' : 'Expandir'}
          >
            {isExpanded ? <FiChevronUp /> : <FiChevronDown />}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="section-products-container">
          {isLoadingProducts ? (
            <div className="loading-products">Carregando produtos...</div>
          ) : sectionProducts && sectionProducts.length > 0 ? (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleProductDragEnd}
            >
              <SortableContext
                items={sectionProducts.map((sp) => sp.product_id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="products-list-inline">
                  {sectionProducts.map((sp) => (
                    <SortableProductItem
                      key={sp.id}
                      product={sp}
                      sectionType={section.section_type}
                      sectionId={section.id}
                      onRemove={(productId) => onRemoveProduct(section.id, productId)}
                      onMove={(productId, productName) => onMoveProduct(section.id, productId, productName)}
                      onToggleProductStatus={onToggleProductStatus}
                      onUpdatePrice={onUpdateProductPrice}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          ) : (
            <div className="no-products">Nenhum produto nesta seção</div>
          )}
        </div>
      )}
    </div>
  );
};

export const StoreSections: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const {
    sections,
    isLoading,
    error,
    createSection,
    updateSection,
    deleteSection,
    toggleSectionVisibility,
    updateSectionsOrder,
    isCreating,
    isUpdating,
    isDeleting,
    isReordering,
  } = useStoreSections();

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingSection, setEditingSection] = useState<string | null>(null);
  const [selectedSection, setSelectedSection] = useState<string | null>(null);
  const [sellerId, setSellerId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: '',
  });

  const { products: sectionProducts, isLoading: isLoadingProducts, updateProductOrder, moveProductToSection, getAvailableProducts, isReordering: isReorderingProducts, isMoving: isMovingProduct } = useSectionProducts(selectedSection);
  const [showAddProducts, setShowAddProducts] = useState(false);
  const [sectionToAddProducts, setSectionToAddProducts] = useState<string | null>(null);
  const [availableProducts, setAvailableProducts] = useState<any[]>([]);
  const [isLoadingAvailable, setIsLoadingAvailable] = useState(false);
  const [isSavingProducts, setIsSavingProducts] = useState(false);
  
  // Estados para seleção múltipla e filtros
  const [selectedProductIds, setSelectedProductIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ACTIVE' | 'INACTIVE' | 'ALL'>('ACTIVE');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [genderFilter, setGenderFilter] = useState<string>('');
  const [showCategoryFilter, setShowCategoryFilter] = useState(false);
  const [showSubcategoryFilter, setShowSubcategoryFilter] = useState(false);
  const [selectedSubcategories, setSelectedSubcategories] = useState<string[]>([]);
  const [productsInSection, setProductsInSection] = useState<Set<string>>(new Set());
  const [productsWithoutSection, setProductsWithoutSection] = useState<Set<string>>(new Set());
  const [showOnlyWithoutSection, setShowOnlyWithoutSection] = useState<boolean>(false);
  const [productToMove, setProductToMove] = useState<{ productId: string; productName: string } | null>(null);
  const [saveStatus, setSaveStatus] = useState<{ type: 'success' | 'error' | null; message: string }>({ type: null, message: '' });
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());
  const [editingTitleId, setEditingTitleId] = useState<string | null>(null);
  const [confirmModal, setConfirmModal] = useState<{
    show: boolean;
    products: string[];
    onConfirm: (() => void) | null;
    onCancel: (() => void) | null;
  }>({ show: false, products: [], onConfirm: null, onCancel: null });
  const [simpleConfirmModal, setSimpleConfirmModal] = useState<{
    show: boolean;
    message: string;
    onConfirm: (() => void) | null;
    onCancel: (() => void) | null;
  }>({ show: false, message: '', onConfirm: null, onCancel: null });
  const hasInitializedRef = useRef(false);

  // Configurar sensors para drag and drop
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8, // Requer 8px de movimento antes de ativar o drag
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Buscar seller_id
  useEffect(() => {
    const fetchSellerId = async () => {
      if (!user) return;

      const { data: sellerProfile, error } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .single();

      if (error || !sellerProfile) {
        console.error('Erro ao buscar seller_id:', error);
        return;
      }

      setSellerId(sellerProfile.id);
    };

    fetchSellerId();
  }, [user]);

  const handleCreateSection = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createSection({
        name: formData.name,
      });
      setFormData({ name: '' });
      setShowCreateForm(false);
      setSaveStatus({ type: 'success', message: 'Seção criada com sucesso!' });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 3000);
    } catch (error: any) {
      setSaveStatus({ type: 'error', message: `Erro ao criar seção: ${error.message}` });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 5000);
    }
  };

  const handleUpdateSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSection) return;

    try {
      await updateSection({
        id: editingSection,
        data: {
          name: formData.name,
        },
      });
      setFormData({ name: '' });
      setEditingSection(null);
      setSaveStatus({ type: 'success', message: 'Seção atualizada com sucesso!' });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 3000);
    } catch (error: any) {
      setSaveStatus({ type: 'error', message: `Erro ao atualizar seção: ${error.message}` });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 5000);
    }
  };

  const handleUpdateSectionName = async (id: string, name: string) => {
    try {
      await updateSection({
        id,
        data: {
          name,
        },
      });
      setSaveStatus({ type: 'success', message: 'Nome da seção atualizado com sucesso!' });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 3000);
    } catch (error: any) {
      setSaveStatus({ type: 'error', message: `Erro ao atualizar nome: ${error.message}` });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 5000);
    }
  };

  const handleDeleteSection = async (id: string) => {
    const section = sections.find((s) => s.id === id);
    
    if (!section) return;

    // Se a seção estiver vazia, usar confirmação simples
    if (!section.product_count || section.product_count === 0) {
      const shouldContinue = await new Promise<boolean>((resolve) => {
        setSimpleConfirmModal({
          show: true,
          message: 'Tem certeza que deseja excluir esta seção? Esta ação não pode ser desfeita.',
          onConfirm: async () => {
            setSimpleConfirmModal({ show: false, message: '', onConfirm: null, onCancel: null });
            
            try {
              await deleteSection(id);
              if (selectedSection === id) {
                setSelectedSection(null);
              }
              // Remover da lista de expandidas se estiver
              const newExpanded = new Set(expandedSections);
              newExpanded.delete(id);
              setExpandedSections(newExpanded);
              
              setSaveStatus({ 
                type: 'success', 
                message: 'Seção excluída com sucesso!' 
              });
              setTimeout(() => setSaveStatus({ type: null, message: '' }), 3000);
            } catch (error: any) {
              setSaveStatus({ 
                type: 'error', 
                message: `Erro ao deletar seção: ${error.message}` 
              });
              setTimeout(() => setSaveStatus({ type: null, message: '' }), 5000);
            }
            
            resolve(true);
          },
          onCancel: () => {
            setSimpleConfirmModal({ show: false, message: '', onConfirm: null, onCancel: null });
            resolve(false);
          },
        });
      });

      if (!shouldContinue) {
        return;
      }
      return;
    }

    // Se a seção tiver produtos, verificar quais ficarão sem seção
    try {
      // Buscar todos os produtos desta seção
      const { data: sectionProducts, error: sectionProductsError } = await supabase
        .from('seller_store_section_products')
        .select('product_id, product:products(id, name)')
        .eq('section_id', id);

      if (sectionProductsError) {
        throw new Error(`Erro ao buscar produtos: ${sectionProductsError.message}`);
      }

      if (!sectionProducts || sectionProducts.length === 0) {
        // Não há produtos na tabela de relacionamento, deletar normalmente
        const shouldContinue = await new Promise<boolean>((resolve) => {
          setSimpleConfirmModal({
            show: true,
            message: 'Tem certeza que deseja excluir esta seção? Esta ação não pode ser desfeita.',
            onConfirm: async () => {
              setSimpleConfirmModal({ show: false, message: '', onConfirm: null, onCancel: null });
              
              try {
                await deleteSection(id);
                if (selectedSection === id) {
                  setSelectedSection(null);
                }
                const newExpanded = new Set(expandedSections);
                newExpanded.delete(id);
                setExpandedSections(newExpanded);
                
                setSaveStatus({ 
                  type: 'success', 
                  message: 'Seção excluída com sucesso!' 
                });
                setTimeout(() => setSaveStatus({ type: null, message: '' }), 3000);
              } catch (error: any) {
                setSaveStatus({ 
                  type: 'error', 
                  message: `Erro ao deletar seção: ${error.message}` 
                });
                setTimeout(() => setSaveStatus({ type: null, message: '' }), 5000);
              }
              
              resolve(true);
            },
            onCancel: () => {
              setSimpleConfirmModal({ show: false, message: '', onConfirm: null, onCancel: null });
              resolve(false);
            },
          });
        });

        if (!shouldContinue) {
          return;
        }
        return;
      }

      const productIds = sectionProducts.map((sp: any) => sp.product_id).filter(Boolean);

      if (productIds.length === 0) {
        // Não há produtos, deletar normalmente
        if (!confirm('Tem certeza que deseja excluir esta seção? Esta ação não pode ser desfeita.')) {
          return;
        }

        await deleteSection(id);
        if (selectedSection === id) {
          setSelectedSection(null);
        }
        const newExpanded = new Set(expandedSections);
        newExpanded.delete(id);
        setExpandedSections(newExpanded);
        return;
      }

      // Buscar todos os produtos que estão em outras seções (otimizado - uma única query)
      const { data: productsInOtherSections, error: otherSectionsError } = await supabase
        .from('seller_store_section_products')
        .select('product_id')
        .in('product_id', productIds)
        .neq('section_id', id);

      if (otherSectionsError) {
        throw new Error(`Erro ao verificar outras seções: ${otherSectionsError.message}`);
      }

      // Criar Set com IDs de produtos que estão em outras seções
      const productsInOtherSectionsSet = new Set(
        (productsInOtherSections || []).map((p: any) => p.product_id)
      );

      // Identificar produtos que ficarão sem seção (não estão em outras seções)
      const productsWithoutOtherSections = productIds.filter(
        (productId) => !productsInOtherSectionsSet.has(productId)
      );

      // Buscar nomes dos produtos que ficarão sem seção
      const productNames: string[] = [];
      for (const productId of productsWithoutOtherSections) {
        const productData = sectionProducts.find((sp: any) => sp.product_id === productId);
        // Verificar se product é um objeto (não array) e tem name
        const product = productData?.product as any;
        const productName = Array.isArray(product) ? (product[0]?.name as string | undefined) : (product?.name as string | undefined);
        if (productName) {
          productNames.push(productName);
        } else {
          // Se não tiver nome no relacionamento, buscar diretamente
          const { data: productDataDirect } = await supabase
            .from('products')
            .select('name')
            .eq('id', productId)
            .single();
          if (productDataDirect?.name) {
            productNames.push(productDataDirect.name);
          }
        }
      }

      // Se houver produtos que ficarão sem seção, mostrar modal
      if (productsWithoutOtherSections.length > 0) {
        const shouldContinue = await new Promise<boolean>((resolve) => {
          setConfirmModal({
            show: true,
            products: productNames,
            onConfirm: async () => {
              setConfirmModal({ show: false, products: [], onConfirm: null, onCancel: null });
              
              try {
                // Deletar a seção (os vínculos são removidos pelo hook; os produtos continuam ativos e ficam "sem seção")
                await deleteSection(id);

                // Limpar estados
                if (selectedSection === id) {
                  setSelectedSection(null);
                }
                const newExpanded = new Set(expandedSections);
                newExpanded.delete(id);
                setExpandedSections(newExpanded);

                // Invalidar queries para atualizar dados
                await Promise.all([
                  queryClient.invalidateQueries({ queryKey: ['section-products'] }),
                  queryClient.invalidateQueries({ queryKey: ['store-sections'] }),
                ]);

                setSaveStatus({ 
                  type: 'success', 
                  message: 'Seção excluída com sucesso!' 
                });
                setTimeout(() => setSaveStatus({ type: null, message: '' }), 3000);
              } catch (error: any) {
                setSaveStatus({ 
                  type: 'error', 
                  message: `Erro ao deletar seção: ${error.message}` 
                });
                setTimeout(() => setSaveStatus({ type: null, message: '' }), 5000);
              }
              
              resolve(true);
            },
            onCancel: () => {
              setConfirmModal({ show: false, products: [], onConfirm: null, onCancel: null });
              resolve(false);
            },
          });
        });

        if (!shouldContinue) {
          return;
        }
      } else {
        // Todos os produtos estão em outras seções, deletar normalmente
        const shouldContinue = await new Promise<boolean>((resolve) => {
          setSimpleConfirmModal({
            show: true,
            message: 'Tem certeza que deseja excluir esta seção? Esta ação não pode ser desfeita.',
            onConfirm: async () => {
              setSimpleConfirmModal({ show: false, message: '', onConfirm: null, onCancel: null });
              
              try {
                await deleteSection(id);
                if (selectedSection === id) {
                  setSelectedSection(null);
                }
                const newExpanded = new Set(expandedSections);
                newExpanded.delete(id);
                setExpandedSections(newExpanded);
                
                setSaveStatus({ 
                  type: 'success', 
                  message: 'Seção excluída com sucesso!' 
                });
                setTimeout(() => setSaveStatus({ type: null, message: '' }), 3000);
              } catch (error: any) {
                setSaveStatus({ 
                  type: 'error', 
                  message: `Erro ao deletar seção: ${error.message}` 
                });
                setTimeout(() => setSaveStatus({ type: null, message: '' }), 5000);
              }
              
              resolve(true);
            },
            onCancel: () => {
              setSimpleConfirmModal({ show: false, message: '', onConfirm: null, onCancel: null });
              resolve(false);
            },
          });
        });

        if (!shouldContinue) {
          return;
        }
      }
    } catch (error: any) {
      alert(`Erro ao verificar produtos: ${error.message}`);
    }
  };

  const handleToggleVisibility = async (id: string, currentStatus: boolean) => {
    try {
      // Se currentStatus = true (visível), queremos ocultar (isActive = false)
      // Se currentStatus = false (oculta), queremos mostrar (isActive = true)
      await toggleSectionVisibility({ id, isActive: !currentStatus });
      const msg = !currentStatus ? 'Seção exibida na loja.' : 'Seção ocultada da loja.';
      setSaveStatus({ type: 'success', message: msg });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 3000);
    } catch (error: any) {
      setSaveStatus({ type: 'error', message: `Erro ao alterar visibilidade: ${error.message}` });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 5000);
    }
  };

  // Handler para quando o drag termina (produtos no modal)
  const handleProductDragEndModal = async (event: any) => {
    if (!selectedSection) return;
    
    const { active, over } = event;

    if (!over || active.id === over.id) {
      return;
    }

    if (!sectionProducts || sectionProducts.length === 0) return;

    const oldIndex = sectionProducts.findIndex((product) => product.product_id === active.id);
    const newIndex = sectionProducts.findIndex((product) => product.product_id === over.id);

    if (oldIndex === -1 || newIndex === -1) {
      return;
    }

    const newOrder = arrayMove(sectionProducts, oldIndex, newIndex);
    const productIds = newOrder.map((sp) => sp.product_id);

    try {
      await updateProductOrder(productIds);
      setSaveStatus({ type: 'success', message: 'Ordem dos produtos atualizada com sucesso!' });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 3000);
    } catch (error: any) {
      setSaveStatus({ type: 'error', message: `Erro ao atualizar ordem dos produtos: ${error.message}` });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 5000);
    }
  };

  // Handler para quando o drag termina (seções)
  const handleDragEnd = async (event: any) => {
    const { active, over } = event;

    if (!over || active.id === over.id) {
      return; // Não houve mudança de posição
    }

    const oldIndex = sections.findIndex((section) => section.id === active.id);
    const newIndex = sections.findIndex((section) => section.id === over.id);

    if (oldIndex === -1 || newIndex === -1) {
      return; // Índices inválidos
    }

    // Criar nova ordem
    const newOrder = arrayMove(sections, oldIndex, newIndex);
    const sectionIds = newOrder.map((section) => section.id);

    try {
      await updateSectionsOrder(sectionIds);
      setSaveStatus({ type: 'success', message: 'Ordem das seções atualizada com sucesso!' });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 3000);
    } catch (error: any) {
      setSaveStatus({ type: 'error', message: `Erro ao atualizar ordem: ${error.message}` });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 5000);
      // A query será atualizada automaticamente pelo React Query
    }
  };

  // Função removida - não está sendo usada

  // Toggle seleção de produto individual
  const handleToggleProductSelection = (productId: string) => {
    setSelectedProductIds((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(productId)) {
        newSet.delete(productId);
      } else {
        newSet.add(productId);
      }
      return newSet;
    });
  };

  // Calcular produtos filtrados (considerando filtro "sem seção")
  const filteredAvailableProducts = useMemo(() => {
    if (showOnlyWithoutSection) {
      return availableProducts.filter((product) => productsWithoutSection.has(product.id));
    }
    return availableProducts;
  }, [availableProducts, productsWithoutSection, showOnlyWithoutSection]);

  // Selecionar todos / desmarcar todos
  const handleSelectAll = () => {
    const filteredIds = new Set(filteredAvailableProducts.map((p) => p.id));
    const allFilteredSelected = filteredIds.size > 0 && Array.from(filteredIds).every(id => selectedProductIds.has(id));
    
    if (allFilteredSelected) {
      // Desmarcar apenas os produtos filtrados
      setSelectedProductIds((prev) => {
        const newSet = new Set(prev);
        filteredIds.forEach(id => newSet.delete(id));
        return newSet;
      });
    } else {
      // Selecionar todos os produtos filtrados
      setSelectedProductIds((prev) => {
        const newSet = new Set(prev);
        filteredIds.forEach(id => newSet.add(id));
        return newSet;
      });
    }
  };

  // Adicionar múltiplos produtos à seção
  const handleAddMultipleProducts = async () => {
    if (!sectionToAddProducts || selectedProductIds.size === 0) return;

    setIsSavingProducts(true);
    try {
      const productsToAdd = Array.from(selectedProductIds).filter(
        (id) => !productsInSection.has(id)
      );
      const productsToRemove = Array.from(productsInSection).filter(
        (id) => !selectedProductIds.has(id)
      );

      // Verificar se algum produto está sendo removido da última seção
      const productsToRemoveFromLastSection: string[] = [];
      for (const productId of productsToRemove) {
        // Verificar se o produto está em outras seções além da atual
        const { data: otherSections } = await supabase
          .from('seller_store_section_products')
          .select('section_id')
          .eq('product_id', productId)
          .neq('section_id', sectionToAddProducts);

        if (!otherSections || otherSections.length === 0) {
          productsToRemoveFromLastSection.push(productId);
        }
      }

      // Se houver produtos sendo removidos da última seção, mostrar aviso
      if (productsToRemoveFromLastSection.length > 0) {
        const productNamesList = availableProducts
          .filter((p) => productsToRemoveFromLastSection.includes(p.id))
          .map((p) => p.name);

        // Mostrar modal de confirmação customizado
        const shouldContinue = await new Promise<boolean>((resolve) => {
          setConfirmModal({
            show: true,
            products: productNamesList,
            onConfirm: () => {
              setConfirmModal({ show: false, products: [], onConfirm: null, onCancel: null });
              resolve(true);
            },
            onCancel: () => {
              setConfirmModal({ show: false, products: [], onConfirm: null, onCancel: null });
              resolve(false);
            },
          });
        });

        if (!shouldContinue) {
          setIsSavingProducts(false);
          return;
        }

        // Produtos removidos da seção continuam ativos e ficam "sem seção"
      }

      // Remover produtos desmarcados
      if (productsToRemove.length > 0) {
        const { error: removeError } = await supabase
          .from('seller_store_section_products')
          .delete()
          .eq('section_id', sectionToAddProducts)
          .in('product_id', productsToRemove);

        if (removeError) {
          throw new Error(`Erro ao remover produtos da seção: ${removeError.message}`);
        }
      }

      // Adicionar produtos selecionados
      if (productsToAdd.length > 0) {
        // Buscar o maior sort_order para adicionar no final
        const { data: lastProduct } = await supabase
          .from('seller_store_section_products')
          .select('sort_order')
          .eq('section_id', sectionToAddProducts)
          .order('sort_order', { ascending: false })
          .limit(1)
          .single();

        const baseSortOrder = lastProduct ? lastProduct.sort_order + 1 : 0;

        const newProducts = productsToAdd.map((productId, index) => ({
          section_id: sectionToAddProducts,
          product_id: productId,
          sort_order: baseSortOrder + index,
        }));

        const { error: insertError } = await supabase.from('seller_store_section_products').insert(newProducts);

        if (insertError) {
          throw new Error(`Erro ao adicionar produtos à seção: ${insertError.message}`);
        }
      }

      // Atualizar dados
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['section-products'] }),
        queryClient.invalidateQueries({ queryKey: ['store-sections'] }),
        queryClient.refetchQueries({ queryKey: ['section-products'] }),
      ]);

      // Fechar modal após sucesso
      setShowAddProducts(false);
      setSectionToAddProducts(null);

      // Mostrar mensagem de sucesso
      const addedMsg = productsToAdd.length > 0 ? `${productsToAdd.length} produto(s) adicionado(s)` : '';
      const removedMsg = productsToRemove.length > 0 ? `${productsToRemove.length} produto(s) removido(s)` : '';
      const messages = [addedMsg, removedMsg].filter(Boolean);
      
      setSaveStatus({
        type: 'success',
        message: messages.length > 0 
          ? `${messages.join(' e ')} com sucesso!`
          : 'Alterações salvas com sucesso!',
      });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 3000);
    } catch (error: any) {
      setSaveStatus({ type: 'error', message: `Erro ao atualizar produtos: ${error.message}` });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 5000);
    } finally {
      setIsSavingProducts(false);
    }
  };

  const handleRemoveProduct = async (sectionId: string, productId: string) => {
    try {
      // Buscar nome do produto e tipo da seção
      const [{ data: product }, { data: sectionInfo }] = await Promise.all([
        supabase.from('products').select('name').eq('id', productId).single(),
        supabase.from('seller_store_sections').select('section_type, seller_id, category_id, name').eq('id', sectionId).single(),
      ]);

      const productName = product?.name || 'Produto';

      // Para seções AUTO: materializar os demais produtos antes de "remover"
      if (sectionInfo?.section_type === 'AUTO') {
        // Buscar category_id (pode estar no campo ou pesquisando por nome)
        let categoryId: string | null = sectionInfo.category_id ?? null;
        if (!categoryId) {
          const { data: cats } = await supabase.from('product_categories').select('id').eq('name', sectionInfo.name);
          categoryId = cats?.[0]?.id ?? null;
        }

        if (!categoryId) {
          throw new Error('Não foi possível identificar a categoria desta seção automática.');
        }

        // Buscar todos os produtos da seção automática (exceto o que está sendo removido)
        const { data: autoProducts } = await supabase
          .from('products')
          .select('id')
          .eq('seller_id', sectionInfo.seller_id)
          .eq('category_id', categoryId)
          .eq('status', 'ACTIVE')
          .neq('id', productId);

        // Verificar quais já têm registro manual
        const { data: existingRecords } = await supabase
          .from('seller_store_section_products')
          .select('product_id')
          .eq('section_id', sectionId);

        const existingIds = new Set((existingRecords || []).map((r: any) => r.product_id));

        // Inserir os que ainda não têm registro (materializar a seção AUTO)
        const toInsert = (autoProducts || [])
          .filter((p: any) => !existingIds.has(p.id))
          .map((p: any, idx: number) => ({ section_id: sectionId, product_id: p.id, sort_order: idx }));

        if (toInsert.length > 0) {
          const { error: insertError } = await supabase.from('seller_store_section_products').insert(toInsert);
          if (insertError) throw new Error(`Erro ao materializar seção: ${insertError.message}`);
        }

        // Deletar o produto removido (caso já exista na tabela)
        const { error: deleteAutoError } = await supabase
          .from('seller_store_section_products')
          .delete()
          .eq('section_id', sectionId)
          .eq('product_id', productId);

        if (deleteAutoError) {
          throw new Error(`Erro ao remover produto da seção: ${deleteAutoError.message}`);
        }

        // Atualizar cache
        if (sellerId) {
          const updated = await getAvailableProducts(sellerId);
          setAvailableProducts(updated);
        }
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['section-products'] }),
          queryClient.invalidateQueries({ queryKey: ['store-sections'] }),
        ]);
        setSaveStatus({ type: 'success', message: 'Produto removido da seção automática.' });
        setTimeout(() => setSaveStatus({ type: null, message: '' }), 3000);
        return;
      }

      // Verificar se o produto está em outras seções (para seções MANUAL)
      const { data: otherSections, error: otherSectionsError } = await supabase
        .from('seller_store_section_products')
        .select('section_id')
        .eq('product_id', productId)
        .neq('section_id', sectionId);

      if (otherSectionsError) {
        throw new Error(`Erro ao verificar outras seções: ${otherSectionsError.message}`);
      }

      // Se o produto não está em outras seções, ficará sem seção - mostrar modal
      if (!otherSections || otherSections.length === 0) {
        const shouldContinue = await new Promise<boolean>((resolve) => {
          setConfirmModal({
            show: true,
            products: [productName],
            onConfirm: async () => {
              setConfirmModal({ show: false, products: [], onConfirm: null, onCancel: null });

              try {
                // Remover produto da seção (produto continua ativo e fica "sem seção")
                const { error } = await supabase
                  .from('seller_store_section_products')
                  .delete()
                  .eq('section_id', sectionId)
                  .eq('product_id', productId);

                if (error) {
                  throw new Error(`Erro ao remover produto: ${error.message}`);
                }

                // Atualizar lista de produtos disponíveis
                if (sellerId) {
                  const updated = await getAvailableProducts(sellerId);
                  setAvailableProducts(updated);
                }

                // Invalidar queries para atualizar dados
                await Promise.all([
                  queryClient.invalidateQueries({ queryKey: ['section-products'] }),
                  queryClient.invalidateQueries({ queryKey: ['store-sections'] }),
                ]);

                setSaveStatus({
                  type: 'success',
                  message: 'Produto removido da seção. Ele continua ativo e pode ser adicionado a outra seção.'
                });
                setTimeout(() => setSaveStatus({ type: null, message: '' }), 3000);
              } catch (error: any) {
                setSaveStatus({
                  type: 'error',
                  message: `Erro ao remover produto: ${error.message}`
                });
                setTimeout(() => setSaveStatus({ type: null, message: '' }), 5000);
              }

              resolve(true);
            },
            onCancel: () => {
              setConfirmModal({ show: false, products: [], onConfirm: null, onCancel: null });
              resolve(false);
            },
          });
        });

        if (!shouldContinue) {
          return;
        }
      } else {
        // Produto está em outras seções, remover normalmente sem modal
        const { error } = await supabase
          .from('seller_store_section_products')
          .delete()
          .eq('section_id', sectionId)
          .eq('product_id', productId);

        if (error) {
          throw new Error(`Erro ao remover produto: ${error.message}`);
        }

        // Atualizar lista de produtos disponíveis
        if (sellerId) {
          const updated = await getAvailableProducts(sellerId);
          setAvailableProducts(updated);
        }

        // Invalidar queries para atualizar dados
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['section-products'] }),
          queryClient.invalidateQueries({ queryKey: ['store-sections'] }),
        ]);

        setSaveStatus({ type: 'success', message: 'Produto removido com sucesso!' });
        setTimeout(() => setSaveStatus({ type: null, message: '' }), 3000);
      }
    } catch (error: any) {
      setSaveStatus({ type: 'error', message: `Erro ao remover produto: ${error.message}` });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 5000);
    }
  };

  const handleMoveProduct = async (toSectionId: string) => {
    if (!productToMove || !selectedSection) return;

    try {
      await moveProductToSection({
        productId: productToMove.productId,
        fromSectionId: selectedSection,
        toSectionId,
      });
      setProductToMove(null);
      setSaveStatus({ type: 'success', message: 'Produto movido com sucesso!' });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 3000);
      // A query será atualizada automaticamente pelo React Query
    } catch (error: any) {
      setSaveStatus({ type: 'error', message: `Erro ao mover produto: ${error.message}` });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 5000);
    }
  };

  const handleToggleProductStatus = async (productId: string, currentStatus: string, sectionId?: string) => {
    try {
      const newStatus = currentStatus === 'ACTIVE' ? 'DISCONTINUED' : 'ACTIVE';

      // Se o produto está sendo desativado e temos o sectionId, verificar se precisa ser adicionado à tabela
      if (newStatus === 'DISCONTINUED' && sectionId) {
        const section = sections.find(s => s.id === sectionId);
        
        // Se a seção é AUTO, verificar se o produto está na tabela de relacionamento
        if (section && section.section_type === 'AUTO') {
          const { data: existing } = await supabase
            .from('seller_store_section_products')
            .select('id')
            .eq('section_id', sectionId)
            .eq('product_id', productId)
            .single();

          // Se não está na tabela, adicionar para que continue aparecendo mesmo desativado
          if (!existing) {
            // Buscar o maior sort_order para adicionar no final
            const { data: lastProduct } = await supabase
              .from('seller_store_section_products')
              .select('sort_order')
              .eq('section_id', sectionId)
              .order('sort_order', { ascending: false })
              .limit(1)
              .single();

            const newSortOrder = lastProduct ? lastProduct.sort_order + 1 : 0;

            await supabase
              .from('seller_store_section_products')
              .insert({
                section_id: sectionId,
                product_id: productId,
                sort_order: newSortOrder,
              });
          }
        }
      }
      
      const { error } = await supabase
        .from('products')
        .update({ 
          status: newStatus,
          updated_at: new Date().toISOString()
        })
        .eq('id', productId);

      if (error) {
        throw new Error(`Erro ao atualizar status: ${error.message}`);
      }

      setSaveStatus({ 
        type: 'success', 
        message: `Produto ${newStatus === 'ACTIVE' ? 'ativado' : 'desativado'} com sucesso!` 
      });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 3000);
      
      // Remover do cache e refetch para garantir que os dados sejam completamente recarregados
      queryClient.removeQueries({ queryKey: ['section-products'] });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['section-products'] }),
        queryClient.invalidateQueries({ queryKey: ['store-sections'] }),
        queryClient.refetchQueries({ queryKey: ['section-products'] }),
      ]);
    } catch (error: any) {
      setSaveStatus({ type: 'error', message: `Erro ao alterar status: ${error.message}` });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 5000);
    }
  };

  const handleUpdateProductPrice = async (productId: string, price: number, salePrice: number | null) => {
    try {
      const updateData: any = {
        price,
        updated_at: new Date().toISOString()
      };

      // Se salePrice for null ou maior/igual ao preço, remover desconto
      if (salePrice === null || salePrice >= price) {
        updateData.sale_price = null;
        updateData.discount_type = null;
        updateData.discount_value = null;
        updateData.discount_valid_until = null;
      } else {
        updateData.sale_price = salePrice;
        // Calcular porcentagem de desconto
        const discountPercentage = ((price - salePrice) / price) * 100;
        updateData.discount_type = 'percentage';
        updateData.discount_value = discountPercentage;
      }

      const { error } = await supabase
        .from('products')
        .update(updateData)
        .eq('id', productId);

      if (error) {
        throw new Error(`Erro ao atualizar preço: ${error.message}`);
      }

      setSaveStatus({ 
        type: 'success', 
        message: 'Preço atualizado com sucesso!' 
      });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 3000);
      
      // Invalidar queries para atualizar os dados
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['section-products'] }),
        queryClient.invalidateQueries({ queryKey: ['store-sections'] }),
        queryClient.invalidateQueries({ queryKey: ['seller-products'] }),
      ]);
    } catch (error: any) {
      setSaveStatus({ type: 'error', message: `Erro ao atualizar preço: ${error.message}` });
      setTimeout(() => setSaveStatus({ type: null, message: '' }), 5000);
      throw error;
    }
  };

  // Função para buscar todos os produtos do vendedor com filtros
  const loadAllProductsWithFilters = useCallback(async () => {
    if (!sellerId || !sectionToAddProducts) return;

    setIsLoadingAvailable(true);
    try {
      // Buscar todos os produtos do vendedor
      let query = supabase
        .from('products')
        .select(`
          id,
          name,
          price,
          sale_price,
          status,
          category_id,
          subcategory_id,
          gender,
          product_images(
            id,
            image,
            is_primary
          ),
          categories:category_id(
            id,
            name
          ),
          subcategories:subcategory_id(
            id,
            name
          )
        `)
        .eq('seller_id', sellerId);

      // Filtrar por status (não mostrar DRAFT por padrão)
      if (statusFilter === 'ACTIVE') {
        query = query.eq('status', 'ACTIVE');
      } else if (statusFilter === 'INACTIVE') {
        query = query.eq('status', 'DISCONTINUED');
      } else if (statusFilter === 'ALL') {
        query = query.in('status', ['ACTIVE', 'DISCONTINUED']);
      }
      // Se statusFilter não for definido ou for 'ACTIVE', já filtra por ACTIVE acima

      // Filtro por categoria
      if (selectedCategories.length > 0) {
        query = query.in('category_id', selectedCategories);
      }

      // Filtro por subcategoria
      if (selectedSubcategories.length > 0) {
        query = query.in('subcategory_id', selectedSubcategories);
      }

      // Filtro por gênero (Unissex aparece em Fem e Masc)
      if (genderFilter) {
        if (genderFilter === 'FEMININO') {
          query = query.or('gender.eq.FEMININO,gender.eq.UNISEX');
        } else if (genderFilter === 'MASCULINO') {
          query = query.or('gender.eq.MASCULINO,gender.eq.UNISEX');
        } else {
          query = query.eq('gender', 'UNISEX');
        }
      }

      // Filtro por busca de nome (no servidor para melhor performance)
      if (debouncedSearchQuery) {
        query = query.ilike('name', `%${debouncedSearchQuery}%`);
      }

      // Ordenar por mais recente
      query = query.order('created_at', { ascending: false });

      // Buscar seções do vendedor primeiro (necessário para a query de produtos em seções)
      const { data: sellerSections, error: sectionsError } = await supabase
        .from('seller_store_sections')
        .select('id')
        .eq('seller_id', sellerId);

      if (sectionsError) throw sectionsError;

      const sectionIds = (sellerSections || []).map((s) => s.id);

      // Executar queries em paralelo para melhor performance
      const [
        { data: allProducts, error: productsError },
        { data: sectionProductsData, error: sectionError },
        { data: allSectionProductsData, error: allSectionProductsError }
      ] = await Promise.all([
        query,
        supabase
          .from('seller_store_section_products')
          .select('product_id')
          .eq('section_id', sectionToAddProducts),
        sectionIds.length > 0
          ? supabase
              .from('seller_store_section_products')
              .select('product_id')
              .in('section_id', sectionIds)
          : Promise.resolve({ data: [], error: null })
      ]);

      if (productsError) throw productsError;
      if (sectionError) throw sectionError;
      if (allSectionProductsError) {
        console.error('Erro ao buscar produtos em seções:', allSectionProductsError);
      }

      const productsInCurrentSection = new Set(
        (sectionProductsData || []).map((p) => p.product_id)
      );

      const allSectionProducts = allSectionProductsData || [];

      const productsInAnySection = new Set(
        allSectionProducts.map((p) => p.product_id)
      );

      // Identificar produtos sem seção
      const productsWithoutAnySection = (allProducts || []).filter(
        (p) => !productsInAnySection.has(p.id)
      );

      setAvailableProducts(allProducts || []);
      setProductsInSection(productsInCurrentSection);
      setProductsWithoutSection(new Set(productsWithoutAnySection.map((p) => p.id)));

      // Inicializar seleção com produtos já na seção
      setSelectedProductIds(productsInCurrentSection);
    } catch (error: any) {
      console.error('Erro ao carregar produtos:', error);
      setSaveStatus({ type: 'error', message: `Erro ao carregar produtos: ${error.message}` });
    } finally {
      setIsLoadingAvailable(false);
    }
  }, [sellerId, sectionToAddProducts, debouncedSearchQuery, statusFilter, selectedCategories, genderFilter, selectedSubcategories]);

  // Debounce da busca para melhor performance
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 300); // 300ms de delay

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fechar dropdowns ao clicar fora
  useEffect(() => {
    if (!showAddProducts) return;

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest('.filter-group')) {
        setShowCategoryFilter(false);
        setShowSubcategoryFilter(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showAddProducts]);

  // Bloquear scroll do body quando o modal estiver aberto
  useEffect(() => {
    if (showAddProducts) {
      // Salvar a posição atual do scroll
      const scrollY = window.scrollY;
      // Bloquear o scroll
      document.body.style.position = 'fixed';
      document.body.style.top = `-${scrollY}px`;
      document.body.style.width = '100%';
      document.body.style.overflow = 'hidden';
      
      return () => {
        // Restaurar o scroll quando o modal fechar
        document.body.style.position = '';
        document.body.style.top = '';
        document.body.style.width = '';
        document.body.style.overflow = '';
        window.scrollTo(0, scrollY);
      };
    }
  }, [showAddProducts]);

  // Resetar estados quando fechar o modal
  useEffect(() => {
    if (!showAddProducts) {
      setAvailableProducts([]);
      setSelectedProductIds(new Set());
      setSearchQuery('');
      setStatusFilter('ACTIVE');
      setSelectedCategories([]);
      setGenderFilter('');
      setSelectedSubcategories([]);
      setShowCategoryFilter(false);
      setShowSubcategoryFilter(false);
      setProductsInSection(new Set());
      setProductsWithoutSection(new Set());
    }
  }, [showAddProducts]);

  // Carregar produtos quando o modal abrir ou filtros mudarem
  useEffect(() => {
    if (showAddProducts && sellerId && sectionToAddProducts) {
      loadAllProductsWithFilters();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showAddProducts, sellerId, sectionToAddProducts, debouncedSearchQuery, statusFilter, selectedCategories, genderFilter, selectedSubcategories]);

  // Carregar dados da seção quando editar
  useEffect(() => {
    if (editingSection) {
      const section = sections.find((s) => s.id === editingSection);
      if (section) {
        setFormData({
          name: section.name,
        });
      }
    } else {
      setFormData({ name: '' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingSection]); // Remover sections das dependências para evitar loops

  // Expandir todas as seções por padrão quando carregar (apenas uma vez)
  useEffect(() => {
    if (sections.length > 0 && !hasInitializedRef.current) {
      const allSectionIds = new Set(sections.map((s) => s.id));
      setExpandedSections(allSectionIds);
      hasInitializedRef.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sections.length]); // Executar apenas quando sections.length mudar

  if (isLoading) {
    return (
      <div className="store-sections">
        <div className="store-sections-loading">
          <div className="loading-spinner"></div>
          <p>Carregando seções...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="store-sections-error">
        <h2>Erro ao carregar seções</h2>
        <p>{error.message}</p>
        <button onClick={() => navigate('/area-do-vendedor')}>Voltar ao Início</button>
      </div>
    );
  }

  const selectedSectionData = sections.find((s) => s.id === selectedSection);

  return (
    <div className="store-sections">
      {/* Status Notification */}
      {saveStatus.type && (
          <div className={`status-notification ${saveStatus.type}`}>
            <span>{saveStatus.message}</span>
            <button onClick={() => setSaveStatus({ type: null, message: '' })}>
              <FiX />
            </button>
          </div>
        )}

        {/* Loading Overlay durante reordenação */}
        {(isReordering || isReorderingProducts) && (
          <div className="loading-overlay">
            <div className="loading-spinner"></div>
            <p>Salvando ordem...</p>
          </div>
        )}

        {/* Header */}
        <div className="store-sections-header">
          <button 
            className="btn-back"
            onClick={() => navigate('/area-do-vendedor')}
          >
            <FiArrowLeft /> Voltar
          </button>
          <div className="header-content">
            <div className="header-title-group">
              <h1>Seções da loja</h1>
            </div>
          </div>
          <div className="header-actions">
            <button 
              className="btn-primary"
              onClick={() => setShowCreateForm(true)}
            >
              <FiPlus /> Nova Seção
            </button>
          </div>
        </div>

      {/* Create Section Form */}
      {showCreateForm && (
        <div className="create-section-card">
          <div className="card-header">
            <h2>Criar Nova Seção</h2>
            <button className="btn-close" onClick={() => setShowCreateForm(false)}>
              <FiX />
            </button>
          </div>
          <form onSubmit={handleCreateSection}>
            <div className="form-group">
              <label htmlFor="section-name">Nome da Seção *</label>
              <input
                id="section-name"
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Ex: Destaques, Promoções, etc."
                required
              />
            </div>
            <div className="form-actions">
              <button type="button" className="btn-secondary" onClick={() => setShowCreateForm(false)}>
                Cancelar
              </button>
              <button type="submit" className="btn-primary" disabled={isCreating}>
                {isCreating ? 'Criando...' : 'Criar'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Sections List */}
      <div className="sections-content">
        {sections.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon" aria-hidden>
              <FiPlus />
            </div>
            <h3 className="empty-state-title">Nenhuma seção criada</h3>
            <p className="empty-state-description">
              Organize seus produtos em seções para exibir na sua loja. Crie a primeira seção para começar.
            </p>
            <button
              type="button"
              className="btn-primary empty-state-cta"
              onClick={() => setShowCreateForm(true)}
            >
              <FiPlus aria-hidden /> Criar primeira seção
            </button>
          </div>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={sections.map((s) => s.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="sections-list">
                {sections.map((section) => (
                  <SectionWithProducts
                    key={section.id}
                    section={section}
                    isExpanded={expandedSections.has(section.id)}
                    onToggleExpand={(id) => {
                      const newExpanded = new Set(expandedSections);
                      if (newExpanded.has(id)) {
                        newExpanded.delete(id);
                      } else {
                        newExpanded.add(id);
                      }
                      setExpandedSections(newExpanded);
                    }}
                    onToggleVisibility={handleToggleVisibility}
                    onDelete={handleDeleteSection}
                    isDeleting={isDeleting}
                    onRemoveProduct={handleRemoveProduct}
                    onMoveProduct={(sectionId, productId, productName) => {
                      setSelectedSection(sectionId);
                      setProductToMove({ productId, productName });
                    }}
                    sensors={sensors}
                    onUpdateSectionName={handleUpdateSectionName}
                    isEditingTitle={editingTitleId}
                    onStartEditingTitle={setEditingTitleId}
                    onCancelEditingTitle={() => setEditingTitleId(null)}
                    onToggleProductStatus={handleToggleProductStatus}
                    onUpdateProductPrice={handleUpdateProductPrice}
                    onAddProducts={(sectionId) => {
                      setSectionToAddProducts(sectionId);
                      setShowAddProducts(true);
                    }}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}
      </div>

      {/* Section Detail Modal */}
      {selectedSection && selectedSectionData && (
        <div 
          className="section-detail-modal"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedSection(null);
              setEditingSection(null);
            }
          }}
        >
          <div className="modal-content" onMouseDown={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{selectedSectionData.name}</h2>
              <button 
                className="btn-close" 
                onClick={() => {
                  setSelectedSection(null);
                  setEditingSection(null);
                }}
                title="Fechar modal"
                aria-label="Fechar modal"
                type="button"
              >
                <FiX size={20} />
              </button>
            </div>

            <div className="modal-body">
              {/* Section Info */}
              <div className="section-info-card">
                <div className="info-header">
                  <h3>Informações</h3>
                  {editingSection === selectedSection ? (
                    <button
                      className="btn-secondary btn-sm"
                      onClick={() => {
                        setEditingSection(null);
                        // Restaurar valores originais
                        const section = sections.find((s) => s.id === selectedSection);
                        if (section) {
                          setFormData({
                            name: section.name,
                          });
                        }
                      }}
                      title="Cancelar edição"
                    >
                      <FiX /> Cancelar Edição
                    </button>
                  ) : (
                    <button
                      className="btn-secondary btn-sm"
                      onClick={() => setEditingSection(selectedSection)}
                      title="Editar seção"
                    >
                      <img src={EditarIcon} alt="Editar" /> Editar
                    </button>
                  )}
                </div>
                {editingSection === selectedSection ? (
                  <form onSubmit={handleUpdateSection}>
                    <div className="form-group">
                      <label htmlFor="edit-section-name">Nome</label>
                      <input
                        id="edit-section-name"
                        type="text"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        required
                      />
                    </div>
                    <div className="form-actions">
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => {
                          setEditingSection(null);
                          // Restaurar valores originais
                          const section = sections.find((s) => s.id === selectedSection);
                          if (section) {
                            setFormData({
                              name: section.name,
                            });
                          }
                        }}
                      >
                        Cancelar
                      </button>
                      <button type="submit" className="btn-primary" disabled={isUpdating}>
                        {isUpdating ? 'Salvando...' : 'Salvar'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="info-content">
                    <p><strong>Produtos:</strong> {selectedSectionData.product_count || 0}</p>
                  </div>
                )}
              </div>

              {/* Products List */}
              <div className="products-section">
                <div className="products-header">
                  <h3>Produtos ({sectionProducts.length})</h3>
                  {selectedSectionData.section_type === 'MANUAL' && (
                    <button
                      className="btn-primary btn-sm"
                      onClick={() => setShowAddProducts(true)}
                    >
                      <FiPlus /> Adicionar Produtos
                    </button>
                  )}
                </div>

                {isLoadingProducts ? (
                  <div className="loading-products">Carregando produtos...</div>
                ) : sectionProducts.length === 0 ? (
                  <div className="no-products">
                    <p>Nenhum produto nesta seção.</p>
                    {selectedSectionData.section_type === 'MANUAL' && (
                      <button
                        className="btn-primary"
                        onClick={() => setShowAddProducts(true)}
                      >
                        <FiPlus /> Adicionar Primeiro Produto
                      </button>
                    )}
                  </div>
                ) : (
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handleProductDragEndModal}
                  >
                    <SortableContext
                      items={sectionProducts.map((sp) => sp.product_id)}
                      strategy={verticalListSortingStrategy}
                    >
                      <div className="products-list">
                        {sectionProducts.map((sp) => (
                          <SortableProductItem
                            key={sp.id}
                            product={sp}
                            sectionType={selectedSectionData.section_type}
                            sectionId={selectedSection}
                            onRemove={(productId) => handleRemoveProduct(selectedSection!, productId)}
                            onMove={(productId, productName) => setProductToMove({ productId, productName })}
                            onToggleProductStatus={handleToggleProductStatus}
                            onUpdatePrice={handleUpdateProductPrice}
                          />
                        ))}
                      </div>
                    </SortableContext>
                  </DndContext>
                )}
              </div>

              {/* Modal Actions */}
              <div className="modal-actions">
                <button
                  className="btn-danger"
                  onClick={() => handleDeleteSection(selectedSection)}
                  disabled={isDeleting}
                >
                  Excluir Seção
                </button>
                <button
                  className="btn-primary"
                  onClick={() => {
                    setSelectedSection(null);
                    setEditingSection(null);
                  }}
                >
                  Concluir
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Products Modal */}
      {showAddProducts && sellerId && sectionToAddProducts && (
        <div className="add-products-modal">
          <div className="modal-content modal-content-large">
            <div className="modal-header">
              <h2>Adicionar produtos à seção: {sections.find(s => s.id === sectionToAddProducts)?.name || ''}</h2>
              <button className="btn-close" onClick={() => {
                setShowAddProducts(false);
                setSectionToAddProducts(null);
              }}>
                <FiX />
              </button>
            </div>
            <div className="modal-body">
              {/* Filtros */}
              <div className="products-filters">
                <div className="filter-group">
                  <input
                    type="text"
                    placeholder="Buscar por nome..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="filter-input"
                  />
                </div>
                <div className="filter-group">
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as 'ACTIVE' | 'INACTIVE' | 'ALL')}
                    className="filter-select"
                  >
                    <option value="ALL">Todos</option>
                    <option value="ACTIVE">Ativos</option>
                    <option value="INACTIVE">Inativos</option>
                  </select>
                </div>
                <div className="filter-group">
                  <select
                    value={genderFilter}
                    onChange={(e) => setGenderFilter(e.target.value)}
                    className="filter-select"
                  >
                    <option value="">Todos os gêneros</option>
                    <option value="FEMININO">Feminino</option>
                    <option value="MASCULINO">Masculino</option>
                    <option value="UNISEX">Unissex</option>
                  </select>
                </div>
                <div className="filter-group">
                  <ProductCategoryFilter
                    selectedCategories={selectedCategories}
                    onToggleCategory={(categoryId) => {
                      setSelectedCategories((prev) =>
                        prev.includes(categoryId)
                          ? prev.filter((id) => id !== categoryId)
                          : [...prev, categoryId]
                      );
                      // Limpar subcategorias quando categoria mudar
                      setSelectedSubcategories([]);
                    }}
                    showDropdown={showCategoryFilter}
                    onToggleDropdown={() => setShowCategoryFilter(!showCategoryFilter)}
                    genderFilter={genderFilter}
                  />
                </div>
                <div className="filter-group">
                  <ProductSubcategoryFilter
                    selectedCategories={selectedCategories}
                    selectedSubcategories={selectedSubcategories}
                    onToggleSubcategory={(subcategoryId) => {
                      setSelectedSubcategories((prev) =>
                        prev.includes(subcategoryId)
                          ? prev.filter((id) => id !== subcategoryId)
                          : [...prev, subcategoryId]
                      );
                    }}
                    showDropdown={showSubcategoryFilter}
                    onToggleDropdown={() => setShowSubcategoryFilter(!showSubcategoryFilter)}
                  />
                </div>
                <div className="filter-group" style={{ marginLeft: '20px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '14px', color: '#374151', whiteSpace: 'nowrap' }}>
                    <input
                      type="checkbox"
                      checked={showOnlyWithoutSection}
                      onChange={(e) => setShowOnlyWithoutSection(e.target.checked)}
                      style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#e6a57e', flexShrink: 0 }}
                    />
                    <span style={{ whiteSpace: 'nowrap' }}>Mostrar apenas produtos sem seção</span>
                  </label>
                </div>
              </div>

              {/* Controles de seleção */}
              <div className="selection-controls">
                <div className="selection-info">
                  <label className="select-all-checkbox">
                    <input
                      type="checkbox"
                      checked={filteredAvailableProducts.length > 0 && filteredAvailableProducts.every((p) => selectedProductIds.has(p.id))}
                      onChange={handleSelectAll}
                      disabled={isSavingProducts || filteredAvailableProducts.length === 0}
                    />
                    <span>Selecionar Todos</span>
                  </label>
                </div>
                <button
                  className="btn-primary"
                  onClick={handleAddMultipleProducts}
                  disabled={selectedProductIds.size === 0 || isSavingProducts}
                >
                  {isSavingProducts ? 'Salvando...' : `Confirmar Seleção (${selectedProductIds.size})`}
                </button>
              </div>

              {/* Lista de produtos */}
              {isLoadingAvailable ? (
                <div className="loading-products">Carregando produtos...</div>
              ) : filteredAvailableProducts.length === 0 ? (
                <div className="no-products">
                  <p>Nenhum produto encontrado com os filtros aplicados.</p>
                </div>
              ) : (
                <div className="available-products-list">
                  {filteredAvailableProducts.map((product) => {
                    const isSelected = selectedProductIds.has(product.id);
                    const isInSection = productsInSection.has(product.id);
                    const isWithoutSection = productsWithoutSection.has(product.id);
                    const isInactive = product.status === 'DISCONTINUED';

                    return (
                      <div
                        key={product.id}
                        className={`available-product-item ${isSelected ? 'selected' : ''} ${isInactive ? 'inactive' : ''}`}
                        onClick={(e) => {
                          // Se clicou diretamente no checkbox visual, não fazer nada (o onClick do checkbox já trata)
                          const target = e.target as HTMLElement;
                          if (target.closest('.product-checkbox-right')) {
                            return;
                          }
                          // Se não está desabilitado, toggle seleção ao clicar no card
                          if (!isSavingProducts) {
                            handleToggleProductSelection(product.id);
                          }
                        }}
                      >
                        {/* Badges no canto superior direito */}
                        {isInSection && (
                          <span className="badge badge-info badge-top-right">Adicionado</span>
                        )}
                        {isWithoutSection && !isInSection && (
                          <span className="badge badge-warning badge-top-right">Sem seção</span>
                        )}
                        <div className="product-image">
                          {product.product_images?.find((img: any) => img.is_primary)?.image ? (
                            <img
                              src={product.product_images.find((img: any) => img.is_primary)?.image}
                              alt={product.name}
                            />
                          ) : (
                            <div className="no-image">Sem imagem</div>
                          )}
                        </div>
                        <div className="product-info">
                          <div className="product-meta">
                            {product.categories && (
                              <span className="product-category">
                                {product.categories.name}
                              </span>
                            )}
                            {product.subcategories && (
                              <span className="product-subcategory">
                                {product.subcategories.name}
                              </span>
                            )}
                            {product.gender && (
                              <span className="product-gender">
                                {product.gender.charAt(0).toUpperCase() + product.gender.slice(1).toLowerCase()}
                              </span>
                            )}
                          </div>
                          <div className="product-header">
                            <h4>{product.name}</h4>
                            <div className="product-badges">
                              {isInactive && (
                                <span className="badge badge-inactive">Inativo</span>
                              )}
                            </div>
                          </div>
                          <div className="product-price-container">
                            <span className="product-price">
                              {formatCurrency(
                                product.sale_price && product.sale_price < product.price
                                  ? product.sale_price
                                  : product.price
                              )}
                            </span>
                          </div>
                        </div>
                        {/* Checkbox visual à direita - funcional */}
                        <div 
                          className="product-checkbox-right"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!isSavingProducts) {
                              handleToggleProductSelection(product.id);
                            }
                          }}
                        >
                          {isSelected ? (
                            <FiCheck className="checkbox-icon checked" />
                          ) : (
                            <FiSquare className="checkbox-icon unchecked" />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Move Product Modal */}
      {productToMove && (
        <div className="move-product-modal">
          <div className="modal-content">
            <div className="modal-header">
              <h2>Mover Produto</h2>
              <button className="btn-close" onClick={() => setProductToMove(null)}>
                <FiX />
              </button>
            </div>
            <div className="modal-body">
              <p className="move-product-info">
                Mover <strong>{productToMove.productName}</strong> para qual seção?
              </p>
              <div className="sections-select-list">
                {sections
                  .filter((section) => section.id !== selectedSection)
                  .map((section) => (
                    <button
                      key={section.id}
                      className="section-select-item"
                      onClick={() => handleMoveProduct(section.id)}
                      disabled={isMovingProduct}
                    >
                      <div className="section-select-info">
                        <h4>{section.name}</h4>
                      </div>
                      <span className="section-product-count">
                        {section.product_count || 0} {section.product_count === 1 ? 'produto' : 'produtos'}
                      </span>
                    </button>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Remove Products Modal */}
      {confirmModal.show && (
        <div className="confirm-remove-modal">
          <div className="modal-content modal-content-small">
            <div className="modal-header">
              <h2>Produto(s) ficarão sem seção</h2>
              <button 
                className="btn-close" 
                onClick={() => {
                  if (confirmModal.onCancel) {
                    confirmModal.onCancel();
                  }
                }}
              >
                <FiX />
              </button>
            </div>
            <div className="modal-body">
              <div className="confirm-message">
                <p className="confirm-main-text">
                  O(s) produto(s) abaixo será(ão) removido(s) da seção e ficará(ão) como &quot;sem seção&quot;. Eles continuam ativos e podem ser adicionados a outra seção a qualquer momento.
                </p>
                <div className="product-list-simple">
                  {confirmModal.products.map((productName, index) => (
                    <div key={index} className="product-item-simple">
                      {productName}
                    </div>
                  ))}
                </div>
              </div>
              <div className="modal-actions">
                <button
                  className="btn-secondary"
                  onClick={() => {
                    if (confirmModal.onCancel) {
                      confirmModal.onCancel();
                    }
                  }}
                >
                  Cancelar
                </button>
                <button
                  className="btn-primary"
                  onClick={() => {
                    if (confirmModal.onConfirm) {
                      confirmModal.onConfirm();
                    }
                  }}
                >
                  Continuar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Simple Confirm Modal */}
      {simpleConfirmModal.show && (
        <div className="confirm-remove-modal">
          <div className="modal-content modal-content-small">
            <div className="modal-header">
              <h2>Confirmar exclusão</h2>
              <button 
                className="btn-close" 
                onClick={() => {
                  if (simpleConfirmModal.onCancel) {
                    simpleConfirmModal.onCancel();
                  }
                }}
              >
                <FiX />
              </button>
            </div>
            <div className="modal-body">
              <div className="confirm-message">
                <p className="confirm-main-text">
                  {simpleConfirmModal.message}
                </p>
              </div>
              <div className="modal-actions">
                <button
                  className="btn-secondary"
                  onClick={() => {
                    if (simpleConfirmModal.onCancel) {
                      simpleConfirmModal.onCancel();
                    }
                  }}
                >
                  Cancelar
                </button>
                <button
                  className="btn-primary"
                  onClick={() => {
                    if (simpleConfirmModal.onConfirm) {
                      simpleConfirmModal.onConfirm();
                    }
                  }}
                >
                  Confirmar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
