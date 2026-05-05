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

type TabId = 'identity' | 'filters' | 'stores' | 'pinned';

export const AdminCampaignFormPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEdit = !!id && id !== 'nova';

  const { data: campaigns } = useAdminCampaigns();
  const existing = isEdit ? campaigns?.find(c => c.id === id) : undefined;

  const { mutate: create, isPending: creating } = useCreateCampaign();
  const { mutate: update, isPending: updating } = useUpdateCampaign();

  const [tab, setTab] = useState<TabId>('identity');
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

  const pageStyle: React.CSSProperties = form.background_color
    ? { ['--admin-page-bg' as string]: form.background_color }
    : {};

  const sortCount = form.auto_sort?.length ?? 0;
  const filtersActiveCount =
    (form.filter_gender ? 1 : 0) +
    (form.filter_min_price != null ? 1 : 0) +
    (form.filter_max_price != null ? 1 : 0) +
    (form.filter_categories?.length ? 1 : 0);

  const TABS: Array<{ id: TabId; label: string; badge?: string | number }> = [
    { id: 'identity', label: 'Identidade & datas' },
    { id: 'filters', label: 'Filtros', badge: filtersActiveCount + sortCount || undefined },
    { id: 'stores', label: 'Marcas' },
    { id: 'pinned', label: 'Produtos pinados' },
  ];

  return (
    <div className={s.page} style={pageStyle}>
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
        <div className={s.heroBlock}>
          <EditableHero form={form} onChange={updateForm} />
        </div>

        <nav className={s.tabs}>
          {TABS.map(t => (
            <button
              key={t.id}
              className={`${s.tab} ${tab === t.id ? s.tabActive : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
              {t.badge ? <span className={s.tabBadge}>{t.badge}</span> : null}
            </button>
          ))}
        </nav>

        <div className={s.layout}>
          <div className={s.tabPanel}>
            {tab === 'identity' && <CampaignBasicTab form={form} onChange={updateForm} />}
            {tab === 'filters' && <CampaignFiltersTab form={form} onChange={updateForm} />}
            {tab === 'stores' && (
              <CampaignStoresTab campaignId={existing?.id} disabled={!existing} />
            )}
            {tab === 'pinned' && (
              <CampaignPinnedProductsTab campaignId={existing?.id} disabled={!existing} />
            )}
          </div>

          <aside className={s.previewCol}>
            <LiveProductsPreview campaignId={existing?.id} />
          </aside>
        </div>
      </div>
    </div>
  );
};
