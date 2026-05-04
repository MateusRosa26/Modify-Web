// AdminCampaignFormPage.tsx
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAdminCampaigns } from '@hooks/campaigns/admin/useAdminCampaigns';
import { useCreateCampaign, useUpdateCampaign, type CampaignFormPayload } from '@hooks/campaigns/admin/useCampaignForm';
import { isValidSlugFormat, isReservedSlug } from '@utils/campaign-slug';
import { CampaignBasicTab } from '@components/admin/campaigns/CampaignBasicTab';
import { CampaignStoresTab } from '@components/admin/campaigns/CampaignStoresTab';
import { CampaignFiltersTab } from '@components/admin/campaigns/CampaignFiltersTab';
import { CampaignPinnedProductsTab } from '@components/admin/campaigns/CampaignPinnedProductsTab';
import s from './AdminCampaignFormPage.module.css';

const TABS = ['Básico', 'Marcas', 'Filtros', 'Produtos pinados'] as const;
type Tab = typeof TABS[number];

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
  } as any);

  // Hidrata form com campanha existente quando carregar
  useEffect(() => {
    if (existing) {
      setForm({
        ...existing,
        starts_at: existing.starts_at.slice(0, 16),
        ends_at: existing.ends_at.slice(0, 16),
      } as any);
    }
  }, [existing]);

  const updateForm = (patch: Partial<CampaignFormPayload>) => setForm(f => ({ ...f, ...patch }));

  const onSave = () => {
    // Validações inline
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
        onError: (e: any) => alert(`Erro: ${e.message}`),
      });
    } else {
      create(payload, {
        onSuccess: c => navigate(`/admin/campanhas/${c.id}`),
        onError: (e: any) => alert(`Erro: ${e.message}`),
      });
    }
  };

  return (
    <div className={s.page}>
      <header className={s.header}>
        <h1>{isEdit ? `Editar: ${existing?.name ?? '...'}` : 'Nova campanha'}</h1>
        <button onClick={onSave} className={s.saveButton} disabled={creating || updating}>
          {creating || updating ? 'Salvando…' : 'Salvar'}
        </button>
      </header>

      <nav className={s.tabs}>
        {TABS.map(t => (
          <button key={t} className={`${s.tab} ${tab === t ? s.tabActive : ''}`} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </nav>

      <div className={s.content}>
        {tab === 'Básico' && <CampaignBasicTab form={form} onChange={updateForm} />}
        {tab === 'Marcas' && <CampaignStoresTab campaignId={existing?.id} disabled={!existing} />}
        {tab === 'Filtros' && <CampaignFiltersTab form={form} onChange={updateForm} />}
        {tab === 'Produtos pinados' && <CampaignPinnedProductsTab campaignId={existing?.id} disabled={!existing} />}
      </div>
    </div>
  );
};
