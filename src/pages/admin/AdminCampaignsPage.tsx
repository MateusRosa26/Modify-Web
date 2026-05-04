import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAdminCampaigns } from '@hooks/campaigns/admin/useAdminCampaigns';
import { useDeleteCampaign } from '@hooks/campaigns/admin/useCampaignForm';
import { computeCampaignStatus, type CampaignStatus } from '@/types/campaign';
import s from './AdminCampaignsPage.module.css';

const STATUS_LABELS: Record<CampaignStatus, string> = {
  agendada: 'Agendada',
  ativa: 'Ativa',
  expirada: 'Expirada',
  desligada: 'Desligada',
};

export const AdminCampaignsPage: React.FC = () => {
  const { data: campaigns = [], isLoading } = useAdminCampaigns();
  const { mutate: deleteCampaign } = useDeleteCampaign();
  const [statusFilter, setStatusFilter] = useState<CampaignStatus | 'all'>('all');

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return campaigns;
    return campaigns.filter(c => computeCampaignStatus(c) === statusFilter);
  }, [campaigns, statusFilter]);

  const onDelete = (id: string, name: string) => {
    if (!window.confirm(`Excluir campanha "${name}"? Esta ação não pode ser desfeita.`)) return;
    deleteCampaign(id);
  };

  return (
    <div className={s.page}>
      <header className={s.header}>
        <h1>Campanhas</h1>
        <Link to="/admin/campanhas/nova" className={s.newButton}>+ Nova campanha</Link>
      </header>

      <div className={s.filters}>
        <label>Status:</label>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value as CampaignStatus | 'all')}>
          <option value="all">Todos</option>
          <option value="ativa">Ativa</option>
          <option value="agendada">Agendada</option>
          <option value="expirada">Expirada</option>
          <option value="desligada">Desligada</option>
        </select>
      </div>

      {isLoading && <p>Carregando…</p>}
      {!isLoading && filtered.length === 0 && <p>Nenhuma campanha.</p>}

      <table className={s.table}>
        <thead>
          <tr>
            <th>Nome</th>
            <th>Slug</th>
            <th>Status</th>
            <th>Início</th>
            <th>Fim</th>
            <th>Prioridade</th>
            <th>Ações</th>
          </tr>
        </thead>
        <tbody>
          {filtered.map(c => {
            const status = computeCampaignStatus(c);
            return (
              <tr key={c.id}>
                <td>{c.name}</td>
                <td><code>{c.slug}</code></td>
                <td><span className={`${s.badge} ${s[`badge${status}`]}`}>{STATUS_LABELS[status]}</span></td>
                <td>{new Date(c.starts_at).toLocaleString('pt-BR')}</td>
                <td>{new Date(c.ends_at).toLocaleString('pt-BR')}</td>
                <td>{c.priority}</td>
                <td>
                  <Link to={`/admin/campanhas/${c.id}`} className={s.action}>Editar</Link>
                  <a
                    href={`/campanha/${c.slug}?preview=true`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={s.action}
                  >
                    Pré-visualizar
                  </a>
                  <button className={s.action} onClick={() => onDelete(c.id, c.name)}>Excluir</button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
