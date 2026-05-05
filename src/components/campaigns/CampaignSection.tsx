import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ProductCard } from '@components/marketplace/Cards/ProductCard';
import { useProductsByIds } from '@hooks/product/useProductsByIds';
import { useAnalyticsUnified } from '@hooks/analytics/use-analytics-unified';
import type { CampaignWithProducts } from '@/types/campaign';
import s from './CampaignSection.module.css';

interface CampaignSectionProps {
  data: CampaignWithProducts;
  position?: number;
}

export const CampaignSection: React.FC<CampaignSectionProps> = ({ data, position = 0 }) => {
  const { campaign, product_ids } = data;
  // Defesa: home mostra no máximo 5 produtos em 1 linha; o resto fica
  // só na página dedicada da campanha (CTA "Ver tudo").
  const limitedIds = product_ids.slice(0, 5);
  const { data: products, isLoading } = useProductsByIds(limitedIds);
  const { trackEvent } = useAnalyticsUnified();
  const sectionRef = useRef<HTMLElement>(null);

  // Analytics: campaign_section_view ao entrar no viewport
  useEffect(() => {
    if (!sectionRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          trackEvent({
            event_type: 'campaign_section_view',
            event_data: {
              campaign_id: campaign.id,
              slug: campaign.slug,
              position,
            },
          });
          observer.disconnect();
        }
      },
      { threshold: 0.5 },
    );
    observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, [campaign.id, campaign.slug, position, trackEvent]);

  // Esconde silenciosamente se zero produtos
  if (!isLoading && (!products || products.length === 0)) return null;

  const styleVars: React.CSSProperties = {
    ['--campaign-theme' as string]: campaign.theme_color || undefined,
  };

  return (
    <section
      ref={sectionRef}
      className="marketplace-section marketplace-campaign-section"
      style={styleVars}
    >
      <div className="container">
        <div className="section-header">
          <div className={s.titleBlock}>
            <h2 className="section-title">{campaign.name}</h2>
            {campaign.subtitle && <p className={s.subtitle}>{campaign.subtitle}</p>}
          </div>
          <Link
            to={`/campanha/${campaign.slug}`}
            className="section-link"
            onClick={() =>
              trackEvent({
                event_type: 'campaign_cta_click',
                event_data: { campaign_id: campaign.id, cta_label: campaign.cta_label },
              })
            }
          >
            {campaign.cta_label}
          </Link>
        </div>

        <div className={s.grid}>
          {isLoading
            ? Array.from({ length: 5 }).map((_, i) => <div key={i} className={s.skeleton} />)
            : products!.map(p => (
                <div
                  key={p.id}
                  onClick={() =>
                    trackEvent({
                      event_type: 'campaign_section_click',
                      product_id: p.id,
                      event_data: { campaign_id: campaign.id },
                    })
                  }
                >
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  <ProductCard product={p as any} />
                </div>
              ))}
        </div>
      </div>
    </section>
  );
};
