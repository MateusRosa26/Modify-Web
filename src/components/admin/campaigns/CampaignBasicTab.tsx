import React, { useEffect } from 'react';
import { slugifyCampaign } from '@utils/campaign-slug';
import type { CampaignFormPayload } from '@hooks/campaigns/admin/useCampaignForm';

interface Props {
  form: CampaignFormPayload;
  onChange: (patch: Partial<CampaignFormPayload>) => void;
}

export const CampaignBasicTab: React.FC<Props> = ({ form, onChange }) => {
  // Auto-deriva slug se ainda vazio
  useEffect(() => {
    if (!form.slug && form.name) {
      onChange({ slug: slugifyCampaign(form.name) });
    }
  }, [form.name, form.slug, onChange]);

  return (
    <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(2, 1fr)' }}>
      <label>
        Nome
        <input type="text" value={form.name} onChange={e => onChange({ name: e.target.value })} />
      </label>
      <label>
        Slug (URL)
        <input type="text" value={form.slug} onChange={e => onChange({ slug: e.target.value })} />
        <small>https://www.modifybr.com.br/campanha/<strong>{form.slug || '...'}</strong></small>
      </label>

      <label style={{ gridColumn: '1 / -1' }}>
        Subtítulo (opcional)
        <input type="text" value={form.subtitle ?? ''} onChange={e => onChange({ subtitle: e.target.value })} />
      </label>

      <label style={{ gridColumn: '1 / -1' }}>
        Descrição (opcional)
        <textarea rows={3} value={form.description ?? ''} onChange={e => onChange({ description: e.target.value })} />
      </label>

      <label style={{ gridColumn: '1 / -1' }}>
        URL da imagem hero (opcional)
        <input type="url" value={form.hero_image_url ?? ''} onChange={e => onChange({ hero_image_url: e.target.value })} />
      </label>

      <label>
        Início (BRT)
        <input type="datetime-local" value={form.starts_at as any} onChange={e => onChange({ starts_at: e.target.value as any })} />
      </label>
      <label>
        Fim (BRT)
        <input type="datetime-local" value={form.ends_at as any} onChange={e => onChange({ ends_at: e.target.value as any })} />
      </label>

      <label>
        Prioridade
        <input type="number" value={form.priority ?? 0} onChange={e => onChange({ priority: parseInt(e.target.value) || 0 })} />
        <small>Maior = aparece primeiro na home</small>
      </label>
      <label>
        Limite de produtos
        <input type="number" min={1} value={form.product_limit ?? 30} onChange={e => onChange({ product_limit: Math.max(1, parseInt(e.target.value) || 30) })} />
      </label>

      <label>
        <input type="checkbox" checked={!!form.is_active} onChange={e => onChange({ is_active: e.target.checked })} />
        Ativa (publicada)
      </label>
      <label>
        <input type="checkbox" checked={!!form.show_on_home} onChange={e => onChange({ show_on_home: e.target.checked })} />
        Exibir na home
      </label>

      <label>
        Texto do botão CTA
        <input type="text" value={form.cta_label ?? 'Ver tudo'} onChange={e => onChange({ cta_label: e.target.value })} />
      </label>

      <label>
        Cor do tema (hex)
        <input type="color" value={form.theme_color ?? '#e6a57e'} onChange={e => onChange({ theme_color: e.target.value })} />
        <button type="button" onClick={() => onChange({ theme_color: null })}>Limpar</button>
      </label>

      <label>
        Cor de fundo (hex)
        <input type="color" value={form.background_color ?? '#ffffff'} onChange={e => onChange({ background_color: e.target.value })} />
        <button type="button" onClick={() => onChange({ background_color: null })}>Limpar</button>
      </label>
    </div>
  );
};
