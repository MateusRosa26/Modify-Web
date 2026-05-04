import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useCampaignPinnedProducts, useUpsertPinnedProduct, useRemovePinnedProduct } from '@hooks/campaigns/admin/useCampaignPinnedProductsAdmin';

interface Props { campaignId: string | undefined; disabled?: boolean }
interface Product { id: string; name: string; price: number; seller_id: string }

function useProductsSearch(query: string) {
  return useQuery({
    queryKey: ['products-search-admin', query],
    queryFn: async (): Promise<Product[]> => {
      if (!query.trim()) return [];
      const { data, error } = await supabase
        .from('products')
        .select('id, name, price, seller_id')
        .ilike('name', `%${query}%`)
        .eq('status', 'ACTIVE')
        .limit(10);
      if (error) throw error;
      return data ?? [];
    },
    enabled: query.length >= 2,
  });
}

export const CampaignPinnedProductsTab: React.FC<Props> = ({ campaignId, disabled }) => {
  const { data: pinned = [] } = useCampaignPinnedProducts(campaignId);
  const { mutate: upsert } = useUpsertPinnedProduct();
  const { mutate: remove } = useRemovePinnedProduct();
  const [search, setSearch] = useState('');
  const { data: searchResults = [] } = useProductsSearch(search);

  if (disabled) return <p>Salve a campanha primeiro para gerenciar produtos pinados.</p>;
  if (!campaignId) return null;

  const addProduct = (product_id: string) => {
    const newOrder = pinned.length;
    upsert({ campaign_id: campaignId, product_id, sort_order: newOrder });
    setSearch('');
  };

  const move = (product_id: string, dir: -1 | 1) => {
    const list = [...pinned].sort((a, b) => a.sort_order - b.sort_order);
    const i = list.findIndex(p => p.product_id === product_id);
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    list.forEach((p, idx) => upsert({ ...p, sort_order: idx }));
  };

  return (
    <div>
      <input type="text" placeholder="Buscar produto pelo nome…"
             value={search} onChange={e => setSearch(e.target.value)}
             style={{ width: '100%', padding: 8 }} />
      {searchResults.length > 0 && (
        <ul style={{ listStyle: 'none', padding: 0, border: '1px solid #ddd' }}>
          {searchResults.map(p => (
            <li key={p.id} style={{ padding: 8, cursor: 'pointer' }} onClick={() => addProduct(p.id)}>
              {p.name} — R$ {p.price.toFixed(2)}
            </li>
          ))}
        </ul>
      )}

      <ul style={{ listStyle: 'none', padding: 0, marginTop: 16 }}>
        {pinned.sort((a, b) => a.sort_order - b.sort_order).map(p => (
          <li key={p.product_id} style={{ display: 'flex', gap: 8, padding: 8, borderBottom: '1px solid #eee' }}>
            <span style={{ flex: 1 }}>#{p.sort_order + 1} — {p.product_id.slice(0, 8)}…</span>
            <button onClick={() => move(p.product_id, -1)}>↑</button>
            <button onClick={() => move(p.product_id, 1)}>↓</button>
            <button onClick={() => remove({ campaign_id: campaignId, product_id: p.product_id })}>✕</button>
          </li>
        ))}
      </ul>
    </div>
  );
};
