import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import s from './ReconnectVariantModal.module.css';

interface NsVariant {
  id: number;
  values: string[];
  stock: number | string;
}

interface InventoryRow {
  id: string;
  size_name: string | null;
  color_name: string | null;
  quantity: number;
}

interface ReconnectData {
  ns_variants: NsVariant[];
  inventory: InventoryRow[];
}

interface Props {
  productMapId: string;
  onClose: () => void;
}

export const ReconnectVariantModal: React.FC<Props> = ({ productMapId, onClose }) => {
  const qc = useQueryClient();
  const [mappings, setMappings] = useState<Record<number, string>>({});

  const { data, isLoading, error: loadError } = useQuery<ReconnectData>({
    queryKey: ['ns-reconnect-data', productMapId],
    queryFn: async () => {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) throw new Error('not_authenticated');

      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/nuvemshop-fetch-product-variants?product_map_id=${encodeURIComponent(productMapId)}`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `fetch_failed_${res.status}`);
      }
      return (await res.json()) as ReconnectData;
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      if (!data) throw new Error('no_data');
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) throw new Error('not_authenticated');

      const items = Object.entries(mappings)
        .filter(([, invId]) => invId)
        .map(([nsId, invId]) => {
          const nsVar = data.ns_variants.find((v) => String(v.id) === nsId);
          return {
            ns_variant_id: Number(nsId),
            modify_inventory_id: invId,
            raw_color_value: nsVar?.values?.[0] ?? null,
            raw_size_value: nsVar?.values?.[1] ?? null,
            is_unlimited_stock: nsVar?.stock === '' || nsVar?.stock === null,
          };
        });
      if (items.length === 0) throw new Error('select_at_least_one');

      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/nuvemshop-save-variant-mapping`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ product_map_id: productMapId, mappings: items }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `save_failed_${res.status}`);
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ns-unmappable'] });
      qc.invalidateQueries({ queryKey: ['nuvemshop-sync-status'] });
      onClose();
    },
  });

  return (
    <div className={s.overlay} onClick={onClose}>
      <div className={s.modal} onClick={(e) => e.stopPropagation()}>
        <header className={s.header}>
          <h2>Reconectar variantes</h2>
          <button type="button" onClick={onClose} className={s.close} aria-label="Fechar">
            ×
          </button>
        </header>

        {isLoading && <p className={s.muted}>Carregando dados da Nuvemshop...</p>}
        {loadError && (
          <p className={s.error}>Erro ao carregar: {(loadError as Error).message}</p>
        )}

        {data && (
          <>
            <p className={s.help}>
              Para cada variante da Nuvemshop, escolha qual variante do Modify
              corresponde. Variantes não mapeadas serão ignoradas no sync.
            </p>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>Variante NS</th>
                  <th>Variante Modify</th>
                </tr>
              </thead>
              <tbody>
                {data.ns_variants.map((v) => (
                  <tr key={v.id}>
                    <td>
                      <strong>{v.values?.join(' / ') || '—'}</strong>
                      <br />
                      <span className={s.muted}>
                        {v.stock === '' || v.stock === null
                          ? 'Estoque ilimitado'
                          : `Estoque: ${v.stock}`}
                      </span>
                    </td>
                    <td>
                      <select
                        value={mappings[v.id] ?? ''}
                        onChange={(e) =>
                          setMappings({ ...mappings, [v.id]: e.target.value })
                        }
                        className={s.select}
                      >
                        <option value="">— escolher —</option>
                        {data.inventory.map((inv) => (
                          <option key={inv.id} value={inv.id}>
                            {inv.color_name ?? '—'} / {inv.size_name ?? '—'} (qty {inv.quantity})
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <footer className={s.actions}>
              <button type="button" onClick={onClose} className={s.btnSecondary}>
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => save.mutate()}
                disabled={save.isPending || Object.values(mappings).filter((v) => v).length === 0}
                className={s.btnPrimary}
              >
                {save.isPending ? 'Salvando...' : 'Salvar'}
              </button>
            </footer>
            {save.error && (
              <p className={s.error}>Erro ao salvar: {(save.error as Error).message}</p>
            )}
          </>
        )}
      </div>
    </div>
  );
};
