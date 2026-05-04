import React, { useState, useMemo } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { useCampaign, useCampaignProducts } from '@hooks/campaigns';
import { useProductsByIds } from '@hooks/product/useProductsByIds';
import { useAnalyticsUnified } from '@hooks/analytics/use-analytics-unified';
import { usePageSEO } from '@hooks/seo';
import { ProductCard } from '@components/marketplace/Cards/ProductCard';
import { ProductFilters } from '@components/product/ProductFilters';
import { PageHelmet, StructuredData } from '@components/seo';
import { computeCampaignStatus } from '@/types/campaign';
import type { ProductFiltersData } from '@components/product/ProductFilters';
import s from './CampaignPage.module.css';

export const CampaignPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const isPreview = searchParams.get('preview') === 'true';

  // Preview validation é 100% server-side: a flag preview chega na RPC,
  // que checa is_admin() internamente. Cliente não precisa saber se é admin.
  // RLS de campaigns também filtra: admin vê inativas via is_admin() na policy.

  const { data: campaign, isLoading: loadingCampaign } = useCampaign(slug);
  const [filters, setFilters] = useState<ProductFiltersData>({});

  // Mapeia ProductFiltersData -> CampaignExtraFilters (forma esperada pela RPC)
  const extraFilters = useMemo(() => ({
    category: filters.categoryIds?.[0],
    gender: filters.gender ?? undefined,
    min_price: filters.minPrice,
    max_price: filters.maxPrice,
    store_ids: filters.brandIds,
  }), [filters]);

  const { data: resolved } = useCampaignProducts(
    campaign?.id,
    extraFilters,
    isPreview,
  );
  const productIds = useMemo(() => resolved?.map(r => r.product_id) ?? [], [resolved]);
  const { data: products } = useProductsByIds(productIds);
  const { trackEvent } = useAnalyticsUnified();

  // SEO — chamado SEMPRE antes de qualquer early return (Rules of Hooks).
  // Quando campaign for null usa fallback; quando for preview adiciona noindex.
  const seoData = usePageSEO({
    title: campaign ? `${campaign.name} | Modify` : 'Campanha | Modify',
    description: campaign?.subtitle ?? campaign?.description ?? 'Coleção curada de marcas selecionadas',
    canonical: campaign ? `/campanha/${campaign.slug}` : undefined,
    noIndex: isPreview || !campaign,
  });

  // Analytics
  React.useEffect(() => {
    if (campaign) {
      trackEvent({
        event_type: 'campaign_view',
        event_data: {
          campaign_id: campaign.id,
          slug: campaign.slug,
          name: campaign.name,
        },
      });
    }
  }, [campaign, trackEvent]);

  if (loadingCampaign) return <div className={s.loading}>Carregando…</div>;

  // 404 se RLS não retornou a campanha (slug inexistente OU usuário sem
  // permissão pra ver inativa). Admin vê inativas via campaigns_admin_all.
  const status = campaign ? computeCampaignStatus(campaign) : null;
  const isVisibleNow = status === 'ativa';
  if (!campaign || (!isVisibleNow && !isPreview)) {
    return (
      <div className={s.notFound}>
        <h1>Campanha não encontrada</h1>
        <Link to="/" className={s.backLink}>Voltar ao início</Link>
      </div>
    );
  }

  const styleVars: React.CSSProperties = {
    ['--campaign-theme' as string]: campaign.theme_color || undefined,
    ['--campaign-bg' as string]: campaign.background_color || undefined,
  };

  return (
    <div className={s.page} style={styleVars}>
      <PageHelmet seoData={seoData} />
      <StructuredData
        data={[
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: campaign.name,
            description: campaign.subtitle ?? campaign.description ?? '',
            url: `https://www.modifybr.com.br/campanha/${campaign.slug}`,
            mainEntity: {
              '@type': 'ItemList',
              itemListElement: products?.map((p, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                url: `https://www.modifybr.com.br/produto/${p.slug}`,
                name: p.name,
              })) ?? [],
            },
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Início', item: 'https://www.modifybr.com.br/' },
              { '@type': 'ListItem', position: 2, name: 'Campanhas', item: 'https://www.modifybr.com.br/' },
              { '@type': 'ListItem', position: 3, name: campaign.name },
            ],
          },
        ]}
      />

      {(campaign.hero_image_url || campaign.subtitle || campaign.description) && (
        <div
          className={s.hero}
          style={campaign.hero_image_url ? { backgroundImage: `url(${campaign.hero_image_url})` } : undefined}
        >
          <div className={s.heroOverlay}>
            <h1 className={s.heroTitle}>{campaign.name}</h1>
            {campaign.subtitle && <p className={s.heroSubtitle}>{campaign.subtitle}</p>}
            {campaign.description && <p className={s.heroDescription}>{campaign.description}</p>}
          </div>
        </div>
      )}

      <div className={s.layout}>
        <aside className={s.sidebar}>
          <ProductFilters
            filters={filters}
            onFiltersChange={setFilters}
            availableCategories={campaign.filter_categories ?? undefined}
            priceFloor={campaign.filter_min_price ?? undefined}
            priceCeil={campaign.filter_max_price ?? undefined}
            availableGenders={campaign.filter_gender ? [campaign.filter_gender] : undefined}
            // availableStoreIds: lookup via campaign_stores (skip MVP, filtra na RPC)
          />
        </aside>

        <main className={s.main}>
          {products && products.length === 0 ? (
            <div className={s.empty}>
              <h2>Em breve novidades por aqui ✨</h2>
              <p>Estamos preparando os produtos da coleção.</p>
              <Link to="/tendencias" className={s.emptyCta}>Ver tendências</Link>
            </div>
          ) : (
            <div className={s.grid}>
              {products?.map(p => (
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                <ProductCard key={p.id} product={p as any} />
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
