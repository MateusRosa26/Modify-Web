import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface AutocompleteStore {
  id: string;
  slug: string | null;
  brand_name: string;
  profile_image: string | null;
  first_style_tag: string | null;
  product_count: number;
}

export interface AutocompleteProduct {
  id: string;
  name: string;
  price: number;
  sale_price?: number | null;
  slug?: string | null;
  short_id?: string | null;
  genders?: string[] | null;
  primary_gender?: string | null;
  categories?: { slug: string; gender?: string } | null;
  subcategories?: { slug: string } | null;
  image_url?: string | null;
  brand_name: string;
}

interface AutocompleteData {
  stores: AutocompleteStore[];
  products: AutocompleteProduct[];
}

async function fetchAutocomplete(query: string): Promise<AutocompleteData> {
  const q = query.trim();

  try {
  // Run 3 independent queries in parallel
  const [storesByName, storesByTag, productsResult] = await Promise.all([
    // 1. Stores matching by brand name
    supabase
      .from('seller_profiles_visible')
      .select('id, slug, brand_name, profile_image')
      .ilike('brand_name', `%${q}%`)
      .eq('is_accepting_orders', true)
      .limit(3),

    // 2. Stores matching by style tag
    supabase
      .from('seller_profile_tags')
      .select('seller_profile_id')
      .ilike('tag_value', `%${q}%`)
      .limit(10),

    // 3. Products matching by name
    supabase
      .from('products')
      .select(`
        id,
        name,
        price,
        sale_price,
        slug,
        short_id,
        genders,
        primary_gender,
        categories:category_id(slug, gender),
        subcategories:product_subcategories!subcategory_id(slug),
        seller:seller_profiles!seller_id(brand_name),
        images:product_images(image, is_primary)
      `)
      .ilike('name', `%${q}%`)
      .eq('status', 'ACTIVE')
      .eq('is_in_stock', true)
      .order('sales_count', { ascending: false })
      .limit(4),
  ]);

  // Merge stores from name + tag matches (deduplicate by id), keep up to 3
  const seenIds = new Set<string>();
  const mergedStoreBase: Array<{ id: string; slug: string | null; brand_name: string; profile_image: string | null }> = [];

  for (const s of storesByName.data ?? []) {
    if (!seenIds.has(s.id)) {
      seenIds.add(s.id);
      mergedStoreBase.push(s);
    }
  }

  if (storesByTag.data && storesByTag.data.length > 0) {
    const tagStoreIds = [...new Set(storesByTag.data.map(r => r.seller_profile_id))];
    if (tagStoreIds.length > 0) {
      const { data: tagStores } = await supabase
        .from('seller_profiles_visible')
        .select('id, slug, brand_name, profile_image')
        .in('id', tagStoreIds)
        .eq('is_accepting_orders', true)
        .limit(3);

      for (const s of tagStores ?? []) {
        if (!seenIds.has(s.id) && mergedStoreBase.length < 3) {
          seenIds.add(s.id);
          mergedStoreBase.push(s);
        }
      }
    }
  }

  const storeIds = mergedStoreBase.map(s => s.id);

  // Batch enrich stores: product counts + first style tag
  let productCountMap: Record<string, number> = {};
  let firstTagMap: Record<string, string | null> = {};

  if (storeIds.length > 0) {
    const [productCountResult, tagsResult] = await Promise.all([
      supabase
        .from('products')
        .select('seller_id')
        .in('seller_id', storeIds)
        .eq('status', 'ACTIVE')
        .eq('is_in_stock', true),
      supabase
        .from('seller_profile_tags')
        .select('seller_profile_id, tag_value')
        .in('seller_profile_id', storeIds),
    ]);

    // Count products per seller in JS
    for (const row of productCountResult.data ?? []) {
      productCountMap[row.seller_id] = (productCountMap[row.seller_id] ?? 0) + 1;
    }

    // Get first tag value per store, then resolve labels
    const firstTagValues: Record<string, string> = {};
    for (const row of tagsResult.data ?? []) {
      if (!firstTagValues[row.seller_profile_id]) {
        firstTagValues[row.seller_profile_id] = row.tag_value;
      }
    }

    const uniqueTagValues = [...new Set(Object.values(firstTagValues))];
    if (uniqueTagValues.length > 0) {
      const { data: tagLabels } = await supabase
        .from('seller_tags')
        .select('value, label')
        .in('value', uniqueTagValues);

      const labelMap: Record<string, string> = {};
      for (const t of tagLabels ?? []) {
        labelMap[t.value] = t.label;
      }

      for (const [storeId, tagValue] of Object.entries(firstTagValues)) {
        firstTagMap[storeId] = labelMap[tagValue] ?? tagValue;
      }
    }
  }

  const stores: AutocompleteStore[] = mergedStoreBase
    .map(s => ({
      id: s.id,
      slug: s.slug ?? null,
      brand_name: s.brand_name,
      profile_image: s.profile_image ?? null,
      first_style_tag: firstTagMap[s.id] ?? null,
      product_count: productCountMap[s.id] ?? 0,
    }))
    .filter(s => s.product_count > 0);

  // Process products
  const products: AutocompleteProduct[] = (productsResult.data ?? []).map((p: any) => {
    const images: Array<{ image: string; is_primary: boolean }> = Array.isArray(p.images)
      ? p.images
      : [];
    const primaryImg = images.find(img => img.is_primary) ?? images[0];
    const sellerArr = Array.isArray(p.seller) ? p.seller : p.seller ? [p.seller] : [];
    return {
      id: p.id,
      name: p.name,
      price: p.price,
      sale_price: p.sale_price,
      slug: p.slug,
      short_id: p.short_id ?? null,
      genders: p.genders ?? null,
      primary_gender: p.primary_gender ?? null,
      categories: p.categories ?? null,
      subcategories: p.subcategories ?? null,
      image_url: primaryImg?.image ?? null,
      brand_name: sellerArr[0]?.brand_name ?? '',
    };
  });

  return { stores, products };
  } catch (err) {
    console.error('[useSearchAutocomplete] fetchAutocomplete error:', err);
    return { stores: [], products: [] };
  }
}

export function useSearchAutocomplete(query: string) {
  const [debouncedQuery, setDebouncedQuery] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const { data, isLoading } = useQuery({
    queryKey: ['search-autocomplete', debouncedQuery],
    queryFn: () => fetchAutocomplete(debouncedQuery),
    enabled: debouncedQuery.trim().length >= 2,
    staleTime: 30_000,
    gcTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const isPending = query.trim().length >= 2 && (isLoading || debouncedQuery !== query.trim());

  return {
    stores: data?.stores ?? [],
    products: data?.products ?? [],
    isLoading: isPending,
  };
}
