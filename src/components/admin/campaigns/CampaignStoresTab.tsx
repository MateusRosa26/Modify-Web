import React, { useState } from 'react';
import { useCampaignStores, useUpsertCampaignStore, useRemoveCampaignStore } from '@hooks/campaigns/admin/useCampaignStoresAdmin';
import { supabase } from '@lib/supabase';
import { useQuery } from '@tanstack/react-query';

interface Props {
  campaignId: string | undefined;
  disabled?: boolean;
}

interface Seller { id: string; brand_name: string; slug: string }

function useSellersSearch(query: string) {
  return useQuery({
    queryKey: ['sellers-search', query],
    queryFn: async (): Promise<Seller[]> => {
      if (!query.trim()) return [];
      const { data, error } = await supabase
        .from('seller_profiles')
        .select('id, brand_name, slug')
        .ilike('brand_name', `%${query}%`)
        .eq('is_active', true)
        .limit(10);
      if (error) throw error;
      return data ?? [];
    },
    enabled: query.length >= 2,
  });
}

export const CampaignStoresTab: React.FC<Props> = ({ campaignId, disabled }) => {
  const { data: stores = [] } = useCampaignStores(campaignId);
  const { mutate: upsert } = useUpsertCampaignStore();
  const { mutate: remove } = useRemoveCampaignStore();
  const [search, setSearch] = useState('');
  const { data: searchResults = [] } = useSellersSearch(search);

  if (disabled) return <p>Salve a campanha primeiro para gerenciar as marcas.</p>;
  if (!campaignId) return null;

  const addStore = (store_id: string) => {
    upsert({ campaign_id: campaignId, store_id, is_featured: false, sort_order: null });
    setSearch('');
  };

  const toggleFeatured = (store_id: string, current: boolean) => {
    const featured = stores.filter(s => s.is_featured && s.store_id !== store_id);
    const newSortOrder = !current ? featured.length + 1 : null;
    upsert({ campaign_id: campaignId, store_id, is_featured: !current, sort_order: newSortOrder });
  };

  const moveFeatured = (store_id: string, dir: -1 | 1) => {
    const featured = [...stores.filter(s => s.is_featured)].sort((a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999));
    const i = featured.findIndex(s => s.store_id === store_id);
    const j = i + dir;
    if (j < 0 || j >= featured.length) return;
    [featured[i], featured[j]] = [featured[j], featured[i]];
    featured.forEach((s, idx) => upsert({ ...s, sort_order: idx + 1 }));
  };

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <input
          type="text" placeholder="Buscar marca por nome…"
          value={search} onChange={e => setSearch(e.target.value)}
          style={{ width: '100%', padding: 8 }}
        />
        {searchResults.length > 0 && (
          <ul style={{ listStyle: 'none', padding: 0, border: '1px solid #ddd' }}>
            {searchResults.map(r => (
              <li key={r.id} style={{ padding: 8, cursor: 'pointer', borderBottom: '1px solid #eee' }}
                  onClick={() => addStore(r.id)}>
                {r.brand_name} <code style={{ color: '#999' }}>{r.slug}</code>
              </li>
            ))}
          </ul>
        )}
      </div>

      {stores.length === 0 ? (
        <p style={{ color: '#666' }}>Nenhuma marca selecionada. <strong>Vazio = todas as marcas.</strong></p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {stores.map(s => (
            <li key={s.store_id} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: 8, borderBottom: '1px solid #eee' }}>
              <span style={{ flex: 1 }}>{s.store_id.slice(0, 8)}…</span>
              <label>
                <input type="checkbox" checked={s.is_featured}
                       onChange={() => toggleFeatured(s.store_id, s.is_featured)} />
                ⭐ Destaque {s.is_featured && s.sort_order ? `#${s.sort_order}` : ''}
              </label>
              {s.is_featured && (
                <>
                  <button onClick={() => moveFeatured(s.store_id, -1)}>↑</button>
                  <button onClick={() => moveFeatured(s.store_id, 1)}>↓</button>
                </>
              )}
              <button onClick={() => remove({ campaign_id: campaignId, store_id: s.store_id })}>✕</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
