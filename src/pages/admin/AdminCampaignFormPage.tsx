// AdminCampaignFormPage.tsx
import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAdminCampaigns } from '@hooks/campaigns/admin/useAdminCampaigns';
import { useCreateCampaign, useUpdateCampaign, type CampaignFormPayload } from '@hooks/campaigns/admin/useCampaignForm';
import { isValidSlugFormat, isReservedSlug } from '@utils/campaign-slug';
import { computeCampaignStatus } from '@/types/campaign';
import { CampaignBasicTab } from '@components/admin/campaigns/CampaignBasicTab';
import { CampaignStoresTab } from '@components/admin/campaigns/CampaignStoresTab';
import { CampaignFiltersTab } from '@components/admin/campaigns/CampaignFiltersTab';
import { CampaignPinnedProductsTab } from '@components/admin/campaigns/CampaignPinnedProductsTab';
import { CampaignHero } from '@components/campaigns';
import s from './AdminCampaignFormPage.module.css';

const TABS = ['Básico', 'Marcas', 'Filtros', 'Produtos pinados'] as const;
type Tab = typeof TABS[number];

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

  const [tab, setTab] = useState<Tab>('Básico');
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

  // Status calculado a partir do form em edição (live)
  const liveStatus = useMemo(() => {
    try {
      return computeCampaignStatus({
        ...form,
        starts_at: new Date(form.starts_at).toISOString(),
        ends_at: new Date(form.ends_at).toISOString(),
      });
    } catch {
      return null;
    }
  }, [form]);

  const isPending = creating || updating;

  return (
    <div className={s.page}>
      <header className={s.header}>
        <div className={s.headerLeft}>
          <div className={s.breadcrumb}>
            <Link to="/admin/campanhas">Campanhas</Link>
            <span>/</span>
            <span>{isEdit ? 'Editar' : 'Nova'}</span>
          </div>
          <h1 className={s.title}>
            {isEdit ? existing?.name ?? 'Carregando…' : 'Nova campanha'}
          </h1>
        </div>
        <div className={s.headerActions}>
          {liveStatus && (
            <span
              className={`${s.statusBadge} ${
                liveStatus === 'ativa' ? s.active : liveStatus === 'agendada' ? s.scheduled : ''
              }`}
            >
              {STATUS_LABEL[liveStatus] ?? liveStatus}
            </span>
          )}
          <button onClick={onSave} className={s.saveButton} disabled={isPending}>
            {isPending ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </header>

      <nav className={s.tabs}>
        {TABS.map(t => (
          <button
            key={t}
            className={`${s.tab} ${tab === t ? s.tabActive : ''}`}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </nav>

      <div className={s.layout}>
        <div className={s.formCol}>
          {tab === 'Básico' && <CampaignBasicTab form={form} onChange={updateForm} />}
          {tab === 'Marcas' && (
            <CampaignStoresTab campaignId={existing?.id} disabled={!existing} />
          )}
          {tab === 'Filtros' && <CampaignFiltersTab form={form} onChange={updateForm} />}
          {tab === 'Produtos pinados' && (
            <CampaignPinnedProductsTab campaignId={existing?.id} disabled={!existing} />
          )}
        </div>

        <aside className={s.previewCol}>
          <span className={s.previewLabel}>Preview do hero</span>
          <div className={s.previewFrame}>
            <CampaignHero
              name={form.name}
              subtitle={form.subtitle}
              description={form.description}
              heroImageUrl={form.hero_image_url}
              themeColor={form.theme_color}
              backgroundColor={form.background_color}
              compact
            />
            <div className={s.previewMeta}>
              <span><strong>CTA:</strong> {form.cta_label || 'Ver tudo'}</span>
              <span><strong>Limite:</strong> {form.product_limit ?? 30} produtos</span>
              <span><strong>Home:</strong> {form.show_on_home ? 'Sim' : 'Não'}</span>
              <span><strong>Prioridade:</strong> {form.priority ?? 0}</span>
            </div>
          </div>
          <div className={s.previewUrl}>
            modifybr.com.br/campanha/<strong>{form.slug || '...'}</strong>
          </div>
        </aside>
      </div>
    </div>
  );
};
