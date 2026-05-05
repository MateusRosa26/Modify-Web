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
    <div>
      <section className={s.section}>
        <h3 className={s.sectionTitle}>Identificação</h3>
        <div className={s.grid}>
          <div className={s.field}>
            <label className={s.label}>Nome da campanha</label>
            <input
              className={s.input}
              type="text"
              value={form.name}
              placeholder="Ex.: Dia das Mães"
              onChange={e => onChange({ name: e.target.value })}
            />
          </div>
          <div className={s.field}>
            <label className={s.label}>Slug (URL)</label>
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
          <div className={`${s.field} ${s.fullRow}`}>
            <label className={s.label}>Subtítulo</label>
            <input
              className={s.input}
              type="text"
              value={form.subtitle ?? ''}
              placeholder="Frase curta de apoio"
              onChange={e => onChange({ subtitle: e.target.value })}
            />
          </div>
          <div className={`${s.field} ${s.fullRow}`}>
            <label className={s.label}>Descrição</label>
            <textarea
              className={s.textarea}
              rows={3}
              value={form.description ?? ''}
              placeholder="Descrição mais detalhada da campanha (opcional)"
              onChange={e => onChange({ description: e.target.value })}
            />
          </div>
        </div>
      </section>

      <section className={s.section}>
        <h3 className={s.sectionTitle}>Aparência</h3>
        <div className={s.grid}>
          <div className={`${s.field} ${s.fullRow}`}>
            <label className={s.label}>URL da imagem hero</label>
            <input
              className={s.input}
              type="url"
              value={form.hero_image_url ?? ''}
              placeholder="https://..."
              onChange={e => onChange({ hero_image_url: e.target.value })}
            />
            <span className={s.helper}>Imagem de fundo do banner principal da campanha.</span>
          </div>
          <div className={s.field}>
            <label className={s.label}>Cor do tema</label>
            <div className={s.colorRow}>
              <input
                className={s.colorPicker}
                type="color"
                value={form.theme_color ?? '#e6a57e'}
                onChange={e => onChange({ theme_color: e.target.value })}
              />
              <input
                className={s.input}
                type="text"
                value={form.theme_color ?? ''}
                placeholder="#e6a57e"
                onChange={e => onChange({ theme_color: e.target.value || null })}
              />
              <button
                type="button"
                className={s.colorClear}
                onClick={() => onChange({ theme_color: null })}
              >
                Limpar
              </button>
            </div>
          </div>
          <div className={s.field}>
            <label className={s.label}>Cor de fundo</label>
            <div className={s.colorRow}>
              <input
                className={s.colorPicker}
                type="color"
                value={form.background_color ?? '#ffffff'}
                onChange={e => onChange({ background_color: e.target.value })}
              />
              <input
                className={s.input}
                type="text"
                value={form.background_color ?? ''}
                placeholder="#ffffff"
                onChange={e => onChange({ background_color: e.target.value || null })}
              />
              <button
                type="button"
                className={s.colorClear}
                onClick={() => onChange({ background_color: null })}
              >
                Limpar
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className={s.section}>
        <h3 className={s.sectionTitle}>Período</h3>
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
      </section>

      <section className={s.section}>
        <h3 className={s.sectionTitle}>Visibilidade & comportamento</h3>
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
          <div className={`${s.field} ${s.fullRow}`}>
            <label className={s.label}>Texto do botão CTA</label>
            <input
              className={s.input}
              type="text"
              value={form.cta_label ?? 'Ver tudo'}
              onChange={e => onChange({ cta_label: e.target.value })}
            />
          </div>
        </div>
      </section>
    </div>
  );
};
