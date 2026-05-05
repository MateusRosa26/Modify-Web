import React, { useState, useRef, useEffect } from 'react';
import type { CampaignFormPayload } from '@hooks/campaigns/admin/useCampaignForm';
import s from './EditableHero.module.css';

interface Props {
  form: CampaignFormPayload;
  onChange: (patch: Partial<CampaignFormPayload>) => void;
}

type Popover = null | 'image' | 'theme' | 'bg';

export const EditableHero: React.FC<Props> = ({ form, onChange }) => {
  const [open, setOpen] = useState<Popover>(null);
  const ref = useRef<HTMLDivElement>(null);

  // Fecha popover ao clicar fora
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(null);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const styleVars: React.CSSProperties = {
    ...(form.theme_color ? { ['--campaign-theme' as string]: form.theme_color } : {}),
    ...(form.hero_image_url ? { backgroundImage: `url(${form.hero_image_url})` } : {}),
  };

  return (
    <div ref={ref} className={s.hero} style={styleVars}>
      <div className={s.toolbar}>
        <button
          type="button"
          className={s.toolBtn}
          onClick={() => setOpen(open === 'image' ? null : 'image')}
        >
          🖼 Imagem
        </button>
        <button
          type="button"
          className={s.toolBtn}
          onClick={() => setOpen(open === 'theme' ? null : 'theme')}
        >
          <span
            className={s.swatch}
            style={{ background: form.theme_color ?? '#e6a57e' }}
          />
          Tema
        </button>
        <button
          type="button"
          className={s.toolBtn}
          onClick={() => setOpen(open === 'bg' ? null : 'bg')}
        >
          <span
            className={s.swatch}
            style={{ background: form.background_color ?? '#ffffff' }}
          />
          Fundo
        </button>
      </div>

      {open === 'image' && (
        <div className={s.popover}>
          <label>URL da imagem hero</label>
          <input
            type="url"
            placeholder="https://..."
            value={form.hero_image_url ?? ''}
            onChange={e => onChange({ hero_image_url: e.target.value || null })}
          />
          <div className={s.popoverActions}>
            <button type="button" onClick={() => onChange({ hero_image_url: null })}>
              Remover
            </button>
            <button type="button" className={s.primary} onClick={() => setOpen(null)}>
              OK
            </button>
          </div>
        </div>
      )}

      {open === 'theme' && (
        <div className={s.popover}>
          <label>Cor do tema</label>
          <div className={s.colorRow}>
            <input
              type="color"
              value={form.theme_color ?? '#e6a57e'}
              onChange={e => onChange({ theme_color: e.target.value })}
            />
            <input
              type="text"
              value={form.theme_color ?? ''}
              placeholder="#e6a57e"
              onChange={e => onChange({ theme_color: e.target.value || null })}
            />
          </div>
          <div className={s.popoverActions}>
            <button type="button" onClick={() => onChange({ theme_color: null })}>
              Limpar
            </button>
            <button type="button" className={s.primary} onClick={() => setOpen(null)}>
              OK
            </button>
          </div>
        </div>
      )}

      {open === 'bg' && (
        <div className={s.popover}>
          <label>Cor de fundo da página</label>
          <div className={s.colorRow}>
            <input
              type="color"
              value={form.background_color ?? '#ffffff'}
              onChange={e => onChange({ background_color: e.target.value })}
            />
            <input
              type="text"
              value={form.background_color ?? ''}
              placeholder="#ffffff"
              onChange={e => onChange({ background_color: e.target.value || null })}
            />
          </div>
          <div className={s.popoverActions}>
            <button type="button" onClick={() => onChange({ background_color: null })}>
              Limpar
            </button>
            <button type="button" className={s.primary} onClick={() => setOpen(null)}>
              OK
            </button>
          </div>
        </div>
      )}

      <div className={s.overlay}>
        {!form.hero_image_url && !form.name && !form.subtitle && (
          <span className={s.emptyImageHint}>Comece pelo nome da campanha ↓</span>
        )}
        <input
          className={s.titleInput}
          type="text"
          value={form.name}
          placeholder="Nome da campanha"
          onChange={e => onChange({ name: e.target.value })}
        />
        <input
          className={s.subtitleInput}
          type="text"
          value={form.subtitle ?? ''}
          placeholder="Subtítulo (opcional)"
          onChange={e => onChange({ subtitle: e.target.value || null })}
        />
        <textarea
          className={s.descriptionInput}
          rows={2}
          value={form.description ?? ''}
          placeholder="Descrição (opcional)"
          onChange={e => onChange({ description: e.target.value || null })}
        />
      </div>
    </div>
  );
};
