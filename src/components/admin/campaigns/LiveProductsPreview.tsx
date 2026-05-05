import React, { useMemo } from 'react';
import { useCampaignProducts } from '@hooks/campaigns';
import { useProductsByIds } from '@hooks/product/useProductsByIds';
import { ProductCard } from '@components/marketplace/Cards/ProductCard';
import s from './LiveProductsPreview.module.css';

interface Props {
  campaignId: string | undefined;
}

export const LiveProductsPreview: React.FC<Props> = ({ campaignId }) => {
  const { data: resolved, isLoading } = useCampaignProducts(campaignId, {}, true);
  const productIds = useMemo(() => resolved?.map(r => r.product_id) ?? [], [resolved]);
  const { data: products } = useProductsByIds(productIds);

  if (!campaignId) {
    return (
      <div className={s.wrap}>
        <div className={s.header}>
          <span className={s.label}>Preview dos produtos</span>
        </div>
        <div className={s.empty}>
          <h3>Salve a campanha para ver o preview</h3>
          <p>
            Os produtos resolvidos pelos filtros, marcas e pinados aparecem aqui assim que
            você criar a campanha.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={s.wrap}>
      <div className={s.header}>
        <span className={s.label}>Preview dos produtos</span>
        {products && (
          <span className={s.count}>
            {products.length} produto{products.length !== 1 ? 's' : ''}
          </span>
        )}
      </div>

      {isLoading ? (
        <div className={s.grid}>
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className={s.skeletonCard} />
          ))}
        </div>
      ) : !products || products.length === 0 ? (
        <div className={s.empty}>
          <h3>Nenhum produto resolvido</h3>
          <p>
            Ajuste filtros, adicione marcas ou pin produtos para popular esta seção.
          </p>
        </div>
      ) : (
        <div className={s.grid}>
          {products.map(p => (
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            <ProductCard key={p.id} product={p as any} />
          ))}
        </div>
      )}
    </div>
  );
};
