/**
 * Hook for Nuvemshop product import flow.
 * Handles: fetch products, import batch, progress tracking.
 */

import { useState, useCallback } from 'react';
import { supabase } from '@lib/supabase';
import type { ProductQualitySelection } from '@/types/product/quality-system.types';

export interface NsProduct {
  id: number;
  name: string;
  description: string;
  price: string;
  promotional_price: string | null;
  images: Array<{ id: number; src: string; position: number }>;
  variants: Array<{
    id: number;
    values: string[];
    price: string;
    promotional_price: string | null;
    stock: number;
    sku: string | null;
    weight: string | null;
    depth: string | null;
    width: string | null;
    height: string | null;
  }>;
  attributes: string[];
  brand: string;
  tags: string;
  total_stock: number;
  already_imported: boolean;
}

export interface ImportEnrichment {
  genders: string[];
  primaryGender: string;
  category_id: string;
  subcategory_id: string;
  size_chart_id?: string | null;
  subcategory_size_chart_id?: string | null;
}

export interface ColorMapping {
  modify_color_id: string;
  hex: string;
}

export interface ImportResult {
  imported: Array<{ nuvemshop_id: number; modify_id: string; status: string }>;
  drafts: Array<{ nuvemshop_id: number; modify_id: string; status: string; reason: string }>;
  errors: Array<{ nuvemshop_id: number; error: string }>;
}

export function useNuvemshopImport() {
  const [nsProducts, setNsProducts] = useState<NsProduct[]>([]);
  const [totalProducts, setTotalProducts] = useState(0);
  const [isFetching, setIsFetching] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [importProgress, setImportProgress] = useState({ current: 0, total: 0 });
  const [importResults, setImportResults] = useState<ImportResult | null>(null);

  const fetchProducts = useCallback(async () => {
    setIsFetching(true);
    setFetchError(null);
    setNsProducts([]);

    try {
      let allProducts: NsProduct[] = [];
      let page = 1;
      let hasMore = true;

      while (hasMore) {
        const { data, error } = await supabase.functions.invoke('nuvemshop-fetch-products', {
          body: { page, per_page: 200 },
        });

        if (error || !data?.products) {
          throw new Error(data?.error || 'Erro ao buscar produtos');
        }

        allProducts = [...allProducts, ...data.products];
        setNsProducts(allProducts);
        setTotalProducts(data.total);

        hasMore = allProducts.length < data.total;
        page++;

        // Respect rate limits
        if (data.rate_limit_remaining < 5) {
          await new Promise((r) => setTimeout(r, 1000));
        }
      }

      return allProducts;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao buscar produtos';
      setFetchError(msg);
      return [];
    } finally {
      setIsFetching(false);
    }
  }, []);

  const importProducts = useCallback(async (
    selectedProducts: NsProduct[],
    enrichment: ImportEnrichment,
    colorMappings: Record<string, ColorMapping>,
    sizeMappings: Record<string, string>,
    qualitySelection?: ProductQualitySelection | null,
  ): Promise<ImportResult> => {
    setIsImporting(true);
    setImportResults(null);

    const batchSize = 5;
    const total = selectedProducts.length;
    setImportProgress({ current: 0, total });

    const allResults: ImportResult = { imported: [], drafts: [], errors: [] };

    try {
      for (let i = 0; i < total; i += batchSize) {
        const batch = selectedProducts.slice(i, i + batchSize);
        const batchPayload = batch.map((p) => ({
          nuvemshop_id: p.id,
          name: p.name,
          description: p.description,
          price: p.price,
          promotional_price: p.promotional_price,
          images: p.images,
          variants: p.variants,
          attributes: p.attributes,
          brand: p.brand,
        }));

        const { data, error } = await supabase.functions.invoke('nuvemshop-import-products', {
          body: {
            products: batchPayload,
            enrichment,
            color_mappings: colorMappings,
            size_mappings: sizeMappings,
            quality_selection: qualitySelection || null,
          },
        });

        if (error) {
          // Mark all products in batch as failed
          for (const p of batch) {
            allResults.errors.push({ nuvemshop_id: p.id, error: 'Erro no batch' });
          }
        } else if (data) {
          allResults.imported.push(...(data.imported || []));
          allResults.drafts.push(...(data.drafts || []));
          allResults.errors.push(...(data.errors || []));
        }

        setImportProgress({ current: Math.min(i + batchSize, total), total });
      }

      setImportResults(allResults);
      return allResults;
    } finally {
      setIsImporting(false);
    }
  }, []);

  return {
    nsProducts,
    totalProducts,
    isFetching,
    fetchError,
    fetchProducts,
    isImporting,
    importProgress,
    importResults,
    importProducts,
  };
}
