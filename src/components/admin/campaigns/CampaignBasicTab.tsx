import React, { useEffect } from 'react';
import { slugifyCampaign } from '@utils/campaign-slug';
import type { CampaignFormPayload } from '@hooks/campaigns/admin/useCampaignForm';
import s from './AdminCampaignForm.module.css';

interface Props {
  form: CampaignFormPayload;
  onChange: (patch: Partial<CampaignFormPayload>) => void;
}

export const CampaignBasicTab: React.FC<Props> = ({ form, onChange }) => {
  useEffect(() => {
    if (!form.slug && form.name) {
      onChange({ slug: slugifyCampaign(form.name) });
    }
  }, [form.name, form.slug, onChange]);

  return (
    <div className={s.gridSingle}>
      <div className={s.subgroup}>
        <h3 className={s.subgroupTitle}>URL</h3>
        <div className={s.field}>
          <label className={s.label}>Slug</label>
          <input
            className={s.input}
            type="text"
            value={form.slug}
            placeholder="dia-das-maes"
            onChange={e => onChange({ slug: e.target.value })}
          />
          <span className={s.helper}>
            modifybr.com.br/campanha/<strong>{form.slug || '...'}</strong>
          </span>
        </div>
      </div>

      <div className={s.subgroup}>
        <h3 className={s.subgroupTitle}>Período</h3>
        <div className={s.grid}>
          <div className={s.field}>
            <label className={s.label}>Início (BRT)</label>
            <input
              className={s.input}
              type="datetime-local"
              value={form.starts_at}
              onChange={e => onChange({ starts_at: e.target.value })}
            />
          </div>
          <div className={s.field}>
            <label className={s.label}>Fim (BRT)</label>
            <input
              className={s.input}
              type="datetime-local"
              value={form.ends_at}
              onChange={e => onChange({ ends_at: e.target.value })}
            />
          </div>
        </div>
      </div>

      <div className={s.subgroup}>
        <h3 className={s.subgroupTitle}>Visibilidade</h3>
        <div className={s.grid}>
          <label className={s.checkboxRow}>
            <input
              type="checkbox"
              checked={!!form.is_active}
              onChange={e => onChange({ is_active: e.target.checked })}
            />
            Ativa (publicada)
          </label>
          <label className={s.checkboxRow}>
            <input
              type="checkbox"
              checked={!!form.show_on_home}
              onChange={e => onChange({ show_on_home: e.target.checked })}
            />
            Exibir na home
          </label>
        </div>
      </div>

      <div className={s.subgroup}>
        <h3 className={s.subgroupTitle}>Comportamento</h3>
        <div className={s.grid}>
          <div className={s.field}>
            <label className={s.label}>Prioridade na home</label>
            <input
              className={s.input}
              type="number"
              value={form.priority ?? 0}
              onChange={e => onChange({ priority: parseInt(e.target.value) || 0 })}
            />
            <span className={s.helper}>Maior = aparece primeiro.</span>
          </div>
          <div className={s.field}>
            <label className={s.label}>Limite de produtos</label>
            <input
              className={s.input}
              type="number"
              min={1}
              value={form.product_limit ?? 30}
              onChange={e => onChange({ product_limit: Math.max(1, parseInt(e.target.value) || 30) })}
            />
          </div>
        </div>
        <div className={s.field}>
          <label className={s.label}>Texto do botão CTA</label>
          <input
            className={s.input}
            type="text"
            value={form.cta_label ?? 'Ver tudo'}
            onChange={e => onChange({ cta_label: e.target.value })}
          />
        </div>
      </div>
    </div>
  );
};
