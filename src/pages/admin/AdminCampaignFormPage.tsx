// AdminCampaignFormPage.tsx
import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAdminCampaigns } from '@hooks/campaigns/admin/useAdminCampaigns';
import {
  useCreateCampaign,
  useUpdateCampaign,
  type CampaignFormPayload,
} from '@hooks/campaigns/admin/useCampaignForm';
import { isValidSlugFormat, isReservedSlug } from '@utils/campaign-slug';
import { computeCampaignStatus } from '@/types/campaign';
import { CampaignBasicTab } from '@components/admin/campaigns/CampaignBasicTab';
import { CampaignStoresTab } from '@components/admin/campaigns/CampaignStoresTab';
import { CampaignFiltersTab } from '@components/admin/campaigns/CampaignFiltersTab';
import { CampaignPinnedProductsTab } from '@components/admin/campaigns/CampaignPinnedProductsTab';
import { EditableHero } from '@components/admin/campaigns/EditableHero';
import { LiveProductsPreview } from '@components/admin/campaigns/LiveProductsPreview';
import s from './AdminCampaignFormPage.module.css';

const STATUS_LABEL: Record<string, string> = {
  ativa: 'Ativa',
  agendada: 'Agendada',
  encerrada: 'Encerrada',
  rascunho: 'Rascunho',
};

export const AdminCampaignFormPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEdit = !!id && id !== 'nova';

  const { data: campaigns } = useAdminCampaigns();
  const existing = isEdit ? campaigns?.find(c => c.id === id) : undefined;

  const { mutate: create, isPending: creating } = useCreateCampaign();
  const { mutate: update, isPending: updating } = useUpdateCampaign();

  const [form, setForm] = useState<CampaignFormPayload>({
    name: '',
    slug: '',
    starts_at: new Date().toISOString().slice(0, 16),
    ends_at: new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 16),
    is_active: false,
    show_on_home: true,
    product_limit: 30,
    auto_sort: ['rating', 'best_sellers', 'recent'],
    cta_label: 'Ver tudo',
    priority: 0,
  });

  useEffect(() => {
    if (existing) {
      setForm({
        ...existing,
        starts_at: existing.starts_at.slice(0, 16),
        ends_at: existing.ends_at.slice(0, 16),
      });
    }
  }, [existing]);

  const updateForm = (patch: Partial<CampaignFormPayload>) =>
    setForm(f => ({ ...f, ...patch }));

  const onSave = () => {
    if (!form.name.trim()) return alert('Nome obrigatório');
    if (!form.slug.trim()) return alert('Slug obrigatório');
    if (!isValidSlugFormat(form.slug)) return alert('Slug inválido (use somente a-z, 0-9 e -)');
    if (isReservedSlug(form.slug)) return alert('Slug reservado, escolha outro');

    const payload = {
      ...form,
      starts_at: new Date(form.starts_at).toISOString(),
      ends_at: new Date(form.ends_at).toISOString(),
    };

    if (isEdit && existing) {
      update({ id: existing.id, ...payload }, {
        onSuccess: () => navigate('/admin/campanhas'),
        onError: (e: Error) => alert(`Erro: ${e.message}`),
      });
    } else {
      create(payload, {
        onSuccess: c => navigate(`/admin/campanhas/${c.id}`),
        onError: (e: Error) => alert(`Erro: ${e.message}`),
      });
    }
  };

  const liveStatus = useMemo(() => {
    try {
      return computeCampaignStatus({
        is_active: !!form.is_active,
        starts_at: new Date(form.starts_at).toISOString(),
        ends_at: new Date(form.ends_at).toISOString(),
      });
    } catch {
      return null;
    }
  }, [form]);

  const isPending = creating || updating;

  // Aplica background_color da campanha como bg da página inteira (espelha o público)
  const pageStyle: React.CSSProperties = form.background_color
    ? { ['--admin-page-bg' as string]: form.background_color }
    : {};

  return (
    <div className={s.page} style={pageStyle}>
      {/* Header sticky */}
      <header className={s.stickyHeader}>
        <div className={s.stickyHeaderInner}>
          <div className={s.headerLeft}>
            <div className={s.breadcrumb}>
              <Link to="/admin/campanhas">Campanhas</Link>
              <span>/</span>
              <span>{isEdit ? 'Editar' : 'Nova'}</span>
            </div>
            <h1 className={s.title}>
              {isEdit ? existing?.name ?? 'Carregando…' : (form.name || 'Nova campanha')}
            </h1>
          </div>
          <div className={s.headerActions}>
            {liveStatus && (
              <span
                className={`${s.statusBadge} ${
                  liveStatus === 'ativa'
                    ? s.active
                    : liveStatus === 'agendada'
                    ? s.scheduled
                    : ''
                }`}
              >
                {STATUS_LABEL[liveStatus] ?? liveStatus}
              </span>
            )}
            <button onClick={onSave} className={s.saveButton} disabled={isPending}>
              {isPending ? 'Salvando…' : 'Salvar'}
            </button>
          </div>
        </div>
      </header>

      <div className={s.content}>
        {/* Hero editável full-width — visualmente idêntico à campanha pública */}
        <div className={s.heroBlock}>
          <EditableHero form={form} onChange={updateForm} />
        </div>

        {/* 2-col: config (esquerda, sticky) + preview de produtos (direita) */}
        <div className={s.layout}>
          <aside className={s.sidebar}>
            <details className={s.accordion} open>
              <summary className={s.accordionSummary}>
                Identidade & visibilidade
                <span className={s.summaryHint}>{form.slug || 'sem slug'}</span>
              </summary>
              <div className={s.accordionBody}>
                <CampaignBasicTab form={form} onChange={updateForm} />
              </div>
            </details>

            <details className={s.accordion} open>
              <summary className={s.accordionSummary}>
                Filtros & ordenação
                <span className={s.summaryHint}>
                  {form.auto_sort?.length ?? 0} critério{(form.auto_sort?.length ?? 0) !== 1 ? 's' : ''}
                </span>
              </summary>
              <div className={s.accordionBody}>
                <CampaignFiltersTab form={form} onChange={updateForm} />
              </div>
            </details>

            <details className={s.accordion}>
              <summary className={s.accordionSummary}>
                Marcas
                <span className={s.summaryHint}>
                  {existing ? 'editar' : 'salve para gerenciar'}
                </span>
              </summary>
              <div className={s.accordionBody}>
                <CampaignStoresTab campaignId={existing?.id} disabled={!existing} />
              </div>
            </details>

            <details className={s.accordion}>
              <summary className={s.accordionSummary}>
                Produtos pinados
                <span className={s.summaryHint}>
                  {existing ? 'editar' : 'salve para gerenciar'}
                </span>
              </summary>
              <div className={s.accordionBody}>
                <CampaignPinnedProductsTab campaignId={existing?.id} disabled={!existing} />
              </div>
            </details>
          </aside>

          <main>
            <LiveProductsPreview campaignId={existing?.id} />
          </main>
        </div>
      </div>
    </div>
  );
};
