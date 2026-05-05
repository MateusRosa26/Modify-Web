import React, { useState } from 'react';
import {
  useCampaignStores,
  useUpsertCampaignStore,
  useRemoveCampaignStore,
} from '@hooks/campaigns/admin/useCampaignStoresAdmin';
import { supabase } from '@lib/supabase';
import { useQuery } from '@tanstack/react-query';
import s from './AdminCampaignForm.module.css';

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

  if (disabled) {
    return (
      <div className={s.lockedNotice}>
        Salve a campanha primeiro para gerenciar as marcas.
      </div>
    );
  }
  if (!campaignId) return null;

  const addStore = (store_id: string) => {
    upsert({ campaign_id: campaignId, store_id, is_featured: false, sort_order: null });
    setSearch('');
  };

  const toggleFeatured = (store_id: string, current: boolean) => {
    const featured = stores.filter(s2 => s2.is_featured && s2.store_id !== store_id);
    const newSortOrder = !current ? featured.length + 1 : null;
    upsert({ campaign_id: campaignId, store_id, is_featured: !current, sort_order: newSortOrder });
  };

  const moveFeatured = (store_id: string, dir: -1 | 1) => {
    const featured = [...stores.filter(s2 => s2.is_featured)].sort(
      (a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999),
    );
    const i = featured.findIndex(s2 => s2.store_id === store_id);
    const j = i + dir;
    if (j < 0 || j >= featured.length) return;
    [featured[i], featured[j]] = [featured[j], featured[i]];
    featured.forEach((s2, idx) => upsert({ ...s2, sort_order: idx + 1 }));
  };

  return (
    <div>
      <section className={s.section}>
        <h3 className={s.sectionTitle}>Adicionar marca</h3>
        <div className={s.searchBox}>
          <span className={s.searchIcon}>🔍</span>
          <input
            className={s.input}
            type="text"
            placeholder="Buscar marca por nome…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          {searchResults.length > 0 && (
            <ul className={s.searchResults}>
              {searchResults.map(r => (
                <li key={r.id} onClick={() => addStore(r.id)}>
                  {r.brand_name} <code>{r.slug}</code>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className={s.section}>
        <h3 className={s.sectionTitle}>Marcas selecionadas</h3>
        {stores.length === 0 ? (
          <div className={s.empty}>
            Nenhuma marca selecionada. <strong>Vazio = todas as marcas.</strong>
          </div>
        ) : (
          <ul className={s.list}>
            {stores.map(store => (
              <li key={store.store_id} className={s.listItem}>
                <span className={s.listItemMain}>
                  {store.store_id.slice(0, 8)}…
                  {store.is_featured && store.sort_order && (
                    <span className={s.featuredBadge} style={{ marginLeft: 8 }}>
                      ⭐ destaque #{store.sort_order}
                    </span>
                  )}
                </span>
                <label className={s.checkboxRow} style={{ padding: '4px 10px', border: 'none' }}>
                  <input
                    type="checkbox"
                    checked={store.is_featured}
                    onChange={() => toggleFeatured(store.store_id, store.is_featured)}
                  />
                  Destaque
                </label>
                {store.is_featured && (
                  <>
                    <button
                      type="button"
                      className={s.iconBtn}
                      onClick={() => moveFeatured(store.store_id, -1)}
                      aria-label="Subir"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className={s.iconBtn}
                      onClick={() => moveFeatured(store.store_id, 1)}
                      aria-label="Descer"
                    >
                      ↓
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className={`${s.iconBtn} ${s.danger}`}
                  onClick={() => remove({ campaign_id: campaignId, store_id: store.store_id })}
                  aria-label="Remover"
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
