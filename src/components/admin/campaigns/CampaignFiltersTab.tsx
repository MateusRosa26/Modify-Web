import React from 'react';
import type { CampaignFormPayload } from '@hooks/campaigns/admin/useCampaignForm';
import type { AutoSortKey } from '@/types/campaign';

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
    <div style={{ display: 'grid', gap: 24 }}>
      <label>
        Gênero (opcional)
        <select value={form.filter_gender ?? ''} onChange={e => onChange({ filter_gender: e.target.value || null })}>
          <option value="">Todos</option>
          <option value="FEMININO">Feminino</option>
          <option value="MASCULINO">Masculino</option>
        </select>
      </label>

      <div>
        <label>Faixa de preço (opcional)</label>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          R$ <input type="number" min={0} step={1}
            value={form.filter_min_price ?? ''}
            placeholder="Mínimo"
            onChange={e => onChange({ filter_min_price: e.target.value ? parseFloat(e.target.value) : null })}
          />
          até R$
          <input type="number" min={0} step={1}
            value={form.filter_max_price ?? ''}
            placeholder="Máximo"
            onChange={e => onChange({ filter_max_price: e.target.value ? parseFloat(e.target.value) : null })}
          />
        </div>
      </div>

      <div>
        <label>Ordenação dos produtos (top → bottom)</label>
        <p style={{ fontSize: 13, color: '#666' }}>
          Exemplo: <em>Avaliação → Mais vendidos → Recentes</em> = ordena por nota; em empate, por vendas; em empate, por data.
        </p>
        <ol style={{ listStyle: 'none', padding: 0 }}>
          {sort.map((k, i) => (
            <li key={i} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: 8, border: '1px solid #eee', borderRadius: 4, marginBottom: 4 }}>
              <span style={{ flex: 1 }}>{i + 1}. {SORT_LABELS[k]}</span>
              <button onClick={() => moveSortKey(i, -1)} disabled={i === 0}>↑</button>
              <button onClick={() => moveSortKey(i, 1)} disabled={i === sort.length - 1}>↓</button>
              <button onClick={() => removeSortKey(i)}>✕</button>
            </li>
          ))}
        </ol>

        <select onChange={e => { if (e.target.value) { addSortKey(e.target.value as AutoSortKey); e.target.value = ''; } }}>
          <option value="">+ Adicionar critério…</option>
          {SORT_KEYS.filter(k => !sort.includes(k)).map(k => (
            <option key={k} value={k}>{SORT_LABELS[k]}</option>
          ))}
        </select>
      </div>

      <div>
        <label>Categorias (opcional, deixe vazio pra todas)</label>
        <input
          type="text"
          placeholder="ex: Vestidos, Saias (separadas por vírgula)"
          value={(form.filter_categories ?? []).join(', ')}
          onChange={e => {
            const arr = e.target.value.split(',').map(s => s.trim()).filter(Boolean);
            onChange({ filter_categories: arr.length ? arr : null });
          }}
        />
        <small>Use IDs de categoria existentes. UI mais rica de seleção fica pra próxima iteração.</small>
      </div>
    </div>
  );
};
