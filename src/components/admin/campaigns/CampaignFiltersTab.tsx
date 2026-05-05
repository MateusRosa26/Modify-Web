import React from 'react';
import type { CampaignFormPayload } from '@hooks/campaigns/admin/useCampaignForm';
import type { AutoSortKey } from '@/types/campaign';
import s from './AdminCampaignForm.module.css';

interface Props {
  form: CampaignFormPayload;
  onChange: (patch: Partial<CampaignFormPayload>) => void;
}

const SORT_KEYS = ['rating', 'best_sellers', 'recent', 'random'] as const;
const SORT_LABELS: Record<string, string> = {
  rating: '⭐ Avaliação',
  best_sellers: '🛒 Mais vendidos',
  recent: '🆕 Mais recentes',
  random: '🎲 Aleatório',
};

export const CampaignFiltersTab: React.FC<Props> = ({ form, onChange }) => {
  const sort = form.auto_sort ?? [];

  const moveSortKey = (i: number, dir: -1 | 1) => {
    const newSort = [...sort];
    const j = i + dir;
    if (j < 0 || j >= newSort.length) return;
    [newSort[i], newSort[j]] = [newSort[j], newSort[i]];
    onChange({ auto_sort: newSort });
  };

  const removeSortKey = (i: number) => {
    onChange({ auto_sort: sort.filter((_, idx) => idx !== i) });
  };

  const addSortKey = (key: AutoSortKey) => {
    onChange({ auto_sort: [...sort, key] });
  };

  return (
    <div>
      <section className={s.section}>
        <h3 className={s.sectionTitle}>Público & preço</h3>
        <div className={s.grid}>
          <div className={s.field}>
            <label className={s.label}>Gênero</label>
            <select
              className={s.select}
              value={form.filter_gender ?? ''}
              onChange={e => onChange({ filter_gender: e.target.value || null })}
            >
              <option value="">Todos</option>
              <option value="FEMININO">Feminino</option>
              <option value="MASCULINO">Masculino</option>
            </select>
          </div>
          <div className={s.field}>
            <label className={s.label}>Faixa de preço (R$)</label>
            <div className={s.inlineRange}>
              <input
                className={s.input}
                type="number"
                min={0}
                step={1}
                placeholder="Mínimo"
                value={form.filter_min_price ?? ''}
                onChange={e =>
                  onChange({ filter_min_price: e.target.value ? parseFloat(e.target.value) : null })
                }
              />
              <span>até</span>
              <input
                className={s.input}
                type="number"
                min={0}
                step={1}
                placeholder="Máximo"
                value={form.filter_max_price ?? ''}
                onChange={e =>
                  onChange({ filter_max_price: e.target.value ? parseFloat(e.target.value) : null })
                }
              />
            </div>
          </div>
        </div>
      </section>

      <section className={s.section}>
        <h3 className={s.sectionTitle}>Ordenação dos produtos</h3>
        <p className={s.sectionHint}>
          Os critérios são aplicados de cima para baixo. Ex.: <em>Avaliação → Mais vendidos → Recentes</em>{' '}
          ordena por nota; em empate, por vendas; em empate, por data.
        </p>
        <ol className={s.list}>
          {sort.map((k, i) => (
            <li key={i} className={s.listItem}>
              <span className={s.listItemMain}>
                {i + 1}. {SORT_LABELS[k]}
              </span>
              <button
                type="button"
                className={s.iconBtn}
                onClick={() => moveSortKey(i, -1)}
                disabled={i === 0}
                aria-label="Subir"
              >
                ↑
              </button>
              <button
                type="button"
                className={s.iconBtn}
                onClick={() => moveSortKey(i, 1)}
                disabled={i === sort.length - 1}
                aria-label="Descer"
              >
                ↓
              </button>
              <button
                type="button"
                className={`${s.iconBtn} ${s.danger}`}
                onClick={() => removeSortKey(i)}
                aria-label="Remover"
              >
                ✕
              </button>
            </li>
          ))}
        </ol>

        {SORT_KEYS.filter(k => !sort.includes(k)).length > 0 && (
          <select
            className={s.select}
            style={{ marginTop: 12 }}
            onChange={e => {
              if (e.target.value) {
                addSortKey(e.target.value as AutoSortKey);
                e.target.value = '';
              }
            }}
          >
            <option value="">+ Adicionar critério…</option>
            {SORT_KEYS.filter(k => !sort.includes(k)).map(k => (
              <option key={k} value={k}>
                {SORT_LABELS[k]}
              </option>
            ))}
          </select>
        )}
      </section>

      <section className={s.section}>
        <h3 className={s.sectionTitle}>Categorias</h3>
        <div className={s.field}>
          <input
            className={s.input}
            type="text"
            placeholder="ex: Vestidos, Saias (separadas por vírgula)"
            value={(form.filter_categories ?? []).join(', ')}
            onChange={e => {
              const arr = e.target.value
                .split(',')
                .map(v => v.trim())
                .filter(Boolean);
              onChange({ filter_categories: arr.length ? arr : null });
            }}
          />
          <span className={s.helper}>
            Use IDs de categoria existentes. Vazio = todas as categorias.
          </span>
        </div>
      </section>
    </div>
  );
};
