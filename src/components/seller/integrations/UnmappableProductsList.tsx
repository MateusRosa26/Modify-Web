import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { ReconnectVariantModal } from './ReconnectVariantModal';
import s from './UnmappableProductsList.module.css';

interface UnmappableProduct {
  id: string;
  nuvemshop_product_id: number;
  modify_product_id: string;
  product?: { name: string } | null;
}

interface Props {
  integrationId: string;
}

export const UnmappableProductsList: React.FC<Props> = ({ integrationId }) => {
  const [activeProductMapId, setActiveProductMapId] = useState<string | null>(null);

  const { data: products, isLoading } = useQuery<UnmappableProduct[]>({
    queryKey: ['ns-unmappable', integrationId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('nuvemshop_product_map')
        .select(`
          id,
          nuvemshop_product_id,
          modify_product_id,
          product:products(name)
        `)
        .eq('integration_id', integrationId)
        .eq('sync_status', 'unmappable');
      if (error) throw error;
      // Supabase pode retornar `product` como array (relação) — normalizar.
      return (data ?? []).map((row) => {
        const productField = row.product as
          | { name: string }
          | { name: string }[]
          | null
          | undefined;
        const product = Array.isArray(productField)
          ? (productField[0] ?? null)
          : (productField ?? null);
        return { ...row, product };
      }) as UnmappableProduct[];
    },
  });

  if (isLoading) return <p className={s.muted}>Carregando...</p>;
  if (!products || products.length === 0) {
    return <p className={s.muted}>Nenhum produto precisa de reconexão.</p>;
  }

  return (
    <>
      <ul className={s.list}>
        {products.map((p) => (
          <li key={p.id} className={s.item}>
            <span className={s.name}>
              {p.product?.name ?? `Produto ${p.modify_product_id.slice(0, 8)}`}
            </span>
            <span className={s.nsId}>NS #{p.nuvemshop_product_id}</span>
            <button
              type="button"
              onClick={() => setActiveProductMapId(p.id)}
              className={s.btn}
            >
              Reconectar variantes
            </button>
          </li>
        ))}
      </ul>

      {activeProductMapId && (
        <ReconnectVariantModal
          productMapId={activeProductMapId}
          onClose={() => setActiveProductMapId(null)}
        />
      )}
    </>
  );
};
