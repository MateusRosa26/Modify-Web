import React, { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '@lib/supabase';
import { formatCurrency } from '@utils/formatters';
import { FiImage } from 'react-icons/fi';
import s from './CouponProductSelector.module.css';

interface ProductOption {
  id: string;
  name: string;
  price: number;
  sale_price: number | null;
  seller_id: string;
  image: string | null;
}

interface SectionOption {
  id: string;
  name: string;
  section_type: 'AUTO' | 'MANUAL' | 'FILTER';
  category_id: string | null;
  seller_id: string;
}

interface CouponProductSelectorProps {
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  /** Página do vendedor — filtra apenas produtos deste seller */
  sellerId?: string;
  /** Página do admin — filtra por vendedores selecionados (undefined/vazio = todos) */
  sellerIds?: string[];
}

export const CouponProductSelector: React.FC<CouponProductSelectorProps> = ({
  selectedIds,
  onChange,
  sellerId,
  sellerIds,
}) => {
  const [search, setSearch] = useState('');
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [selectedSectionId, setSelectedSectionId] = useState<string>('');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Fetch sections for the dropdown
  useEffect(() => {
    const fetchSections = async () => {
      let query = supabase
        .from('seller_store_sections')
        .select('id, name, section_type, category_id, seller_id')
        .eq('is_active', true)
        .order('sort_order', { ascending: true });

      if (sellerId) {
        query = query.eq('seller_id', sellerId);
      } else if (sellerIds && sellerIds.length > 0) {
        query = query.in('seller_id', sellerIds);
      }

      const { data } = await query;
      setSections((data as SectionOption[]) ?? []);
    };

    fetchSections();
  }, [sellerId, sellerIds]);

  // Reset section filter when sellerIds change
  useEffect(() => {
    setSelectedSectionId('');
  }, [sellerIds]);

  // Fetch products from Supabase
  const fetchProducts = useCallback(async (searchTerm: string) => {
    setLoading(true);
    try {
      // If MANUAL section, get product IDs from junction table first
      let manualProductIds: string[] | null = null;
      if (selectedSectionId) {
        const section = sections.find(sec => sec.id === selectedSectionId);
        if (section?.section_type === 'MANUAL') {
          const { data: junctionData } = await supabase
            .from('seller_store_section_products')
            .select('product_id')
            .eq('section_id', selectedSectionId);
          manualProductIds = junctionData?.map(j => j.product_id) ?? [];
          if (manualProductIds.length === 0) {
            setProducts([]);
            return;
          }
        }
      }

      let query = supabase
        .from('products')
        .select('id, name, price, sale_price, seller_id, product_images(image, is_primary)')
        .eq('status', 'ACTIVE')
        .order('name', { ascending: true })
        .limit(50);

      // Filtros de seller
      if (sellerId) {
        query = query.eq('seller_id', sellerId);
      } else if (sellerIds && sellerIds.length > 0) {
        query = query.in('seller_id', sellerIds);
      }

      // Filtro de seção
      if (selectedSectionId) {
        const section = sections.find(sec => sec.id === selectedSectionId);
        if (section?.section_type === 'AUTO' && section.category_id) {
          query = query.eq('category_id', section.category_id);
        } else if (manualProductIds) {
          query = query.in('id', manualProductIds);
        }
      }

      // Busca por nome
      if (searchTerm.length >= 2) {
        query = query.ilike('name', `%${searchTerm}%`);
      }

      const { data, error } = await query;
      if (error) {
        console.error('Erro ao buscar produtos:', error);
        setProducts([]);
        return;
      }

      const mapped: ProductOption[] = (data ?? []).map((p: Record<string, unknown>) => {
        const images = p.product_images as { image: string; is_primary: boolean }[] | null;
        const primary = images?.find(img => img.is_primary)?.image ?? images?.[0]?.image ?? null;
        return {
          id: p.id as string,
          name: p.name as string,
          price: p.price as number,
          sale_price: p.sale_price as number | null,
          seller_id: p.seller_id as string,
          image: primary,
        };
      });

      setProducts(mapped);
    } finally {
      setLoading(false);
    }
  }, [sellerId, sellerIds, selectedSectionId, sections]);

  // Debounced search
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchProducts(search), 300);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [search, fetchProducts]);

  // Quando sellerIds mudam no admin, remover produtos que não pertencem mais
  useEffect(() => {
    if (!sellerIds || sellerIds.length === 0 || selectedIds.length === 0) return;

    supabase
      .from('products')
      .select('id, seller_id')
      .in('id', selectedIds)
      .then(({ data }) => {
        if (!data) return;
        const valid = data
          .filter(p => sellerIds!.includes(p.seller_id))
          .map(p => p.id);
        if (valid.length !== selectedIds.length) {
          onChange(valid);
        }
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sellerIds]);

  const handleToggle = (productId: string) => {
    if (selectedIds.includes(productId)) {
      onChange(selectedIds.filter(id => id !== productId));
    } else {
      onChange([...selectedIds, productId]);
    }
  };

  // Nomes dos produtos selecionados para o resumo
  const selectedNames = selectedIds
    .map(id => products.find(p => p.id === id)?.name)
    .filter(Boolean);

  const hasPromoPrice = (p: ProductOption) =>
    p.sale_price !== null && p.sale_price > 0 && p.sale_price < p.price;

  return (
    <>
      <div className={s['filter-row']}>
        {sections.length > 0 && (
          <select
            value={selectedSectionId}
            onChange={(e) => setSelectedSectionId(e.target.value)}
            className={s['section-select']}
          >
            <option value="">Todas as seções</option>
            {sections.map((sec) => (
              <option key={sec.id} value={sec.id}>{sec.name}</option>
            ))}
          </select>
        )}
        <input
          type="text"
          placeholder="Buscar produto..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={s['product-search']}
        />
      </div>

      <div className={s['product-list']}>
        {loading ? (
          <span className={s['product-hint']}>Buscando produtos...</span>
        ) : products.length === 0 ? (
          <span className={s['product-hint']}>Nenhum produto encontrado</span>
        ) : (
          products.map((product) => (
            <label key={product.id} className={s['product-item']}>
              <input
                type="checkbox"
                checked={selectedIds.includes(product.id)}
                onChange={() => handleToggle(product.id)}
              />
              {product.image ? (
                <img
                  src={product.image}
                  alt={product.name}
                  className={s['product-thumb']}
                  width={32}
                  height={32}
                />
              ) : (
                <div className={s['product-placeholder']}>
                  <FiImage size={14} color="#9ca3af" />
                </div>
              )}
              <div className={s['product-info']}>
                <span className={s['product-name']}>{product.name}</span>
                <span className={s['product-price']}>
                  {hasPromoPrice(product) ? (
                    <>
                      <span className={s['product-price-original']}>{formatCurrency(product.price)}</span>
                      {' '}{formatCurrency(product.sale_price!)}
                    </>
                  ) : (
                    formatCurrency(product.price)
                  )}
                </span>
              </div>
            </label>
          ))
        )}
      </div>

      {selectedIds.length > 0 && (
        <span className={s['product-hint']}>
          {selectedIds.length} produto{selectedIds.length > 1 ? 's' : ''} selecionado{selectedIds.length > 1 ? 's' : ''}
          {selectedNames.length > 0 && `: ${selectedNames.join(', ')}`}
        </span>
      )}
    </>
  );
};
