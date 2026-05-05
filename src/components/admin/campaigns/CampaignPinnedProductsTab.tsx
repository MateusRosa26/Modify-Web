import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import {
  useCampaignPinnedProducts,
  useUpsertPinnedProduct,
  useRemovePinnedProduct,
} from '@hooks/campaigns/admin/useCampaignPinnedProductsAdmin';
import s from './AdminCampaignForm.module.css';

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

  if (disabled) {
    return (
      <div className={s.lockedNotice}>
        Salve a campanha primeiro para gerenciar produtos pinados.
      </div>
    );
  }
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
    <div className={s.gridSingle}>
      <div className={s.subgroup}>
        <h3 className={s.subgroupTitle}>Adicionar produto</h3>
        <span className={s.helper}>
          Produtos pinados aparecem antes dos resolvidos pelos filtros.
        </span>
        <div className={s.searchBox}>
          <span className={s.searchIcon}>🔍</span>
          <input
            className={s.input}
            type="text"
            placeholder="Buscar produto pelo nome…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          {searchResults.length > 0 && (
            <ul className={s.searchResults}>
              {searchResults.map(p => (
                <li key={p.id} onClick={() => addProduct(p.id)}>
                  {p.name} — R$ {p.price.toFixed(2)}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className={s.subgroup}>
        <h3 className={s.subgroupTitle}>
          Produtos fixados {pinned.length > 0 && `(${pinned.length})`}
        </h3>
        {pinned.length === 0 ? (
          <div className={s.empty}>Nenhum produto fixado.</div>
        ) : (
          <ul className={s.list}>
            {[...pinned]
              .sort((a, b) => a.sort_order - b.sort_order)
              .map(p => (
                <li key={p.product_id} className={s.listItem}>
                  <span className={s.listItemMain}>
                    #{p.sort_order + 1} — {p.product_id.slice(0, 8)}…
                  </span>
                <button
                  type="button"
                  className={s.iconBtn}
                  onClick={() => move(p.product_id, -1)}
                  aria-label="Subir"
                >
                  ↑
                </button>
                <button
                  type="button"
                  className={s.iconBtn}
                  onClick={() => move(p.product_id, 1)}
                  aria-label="Descer"
                >
                  ↓
                </button>
                <button
                  type="button"
                  className={`${s.iconBtn} ${s.danger}`}
                  onClick={() => remove({ campaign_id: campaignId, product_id: p.product_id })}
                  aria-label="Remover"
                >
                  ✕
                </button>
              </li>
              ))}
          </ul>
        )}
      </div>
    </div>
  );
};
