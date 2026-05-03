import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import s from './FailedJobsList.module.css';

interface FailedJob {
  id: string;
  job_type: string;
  payload: Record<string, unknown>;
  last_error: string | null;
  updated_at: string;
}

interface Props {
  integrationId: string;
}

const JOB_TYPE_LABEL: Record<string, string> = {
  push_stock_to_ns: 'Push de estoque',
  pull_stock_from_ns: 'Pull de venda',
  reconcile_stock_from_ns: 'Reconciliação',
  backfill_then_push: 'Backfill + push',
};

export const FailedJobsList: React.FC<Props> = ({ integrationId }) => {
  const qc = useQueryClient();

  const { data: jobs, isLoading } = useQuery<FailedJob[]>({
    queryKey: ['ns-failed-jobs', integrationId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('nuvemshop_sync_queue')
        .select('id, job_type, payload, last_error, updated_at')
        .eq('integration_id', integrationId)
        .eq('status', 'failed')
        .order('updated_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as FailedJob[];
    },
  });

  const retry = useMutation({
    mutationFn: async (jobId: string) => {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) throw new Error('not_authenticated');

      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/nuvemshop-retry-job`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ jobId }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? 'retry_failed');
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ns-failed-jobs'] });
      qc.invalidateQueries({ queryKey: ['nuvemshop-sync-status'] });
    },
  });

  if (isLoading) return <p className={s.muted}>Carregando...</p>;
  if (!jobs || jobs.length === 0) {
    return <p className={s.muted}>Nenhum job com falha.</p>;
  }

  return (
    <div className={s.wrap}>
      <table className={s.table}>
        <thead>
          <tr>
            <th>Tipo</th>
            <th>Erro</th>
            <th>Quando</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {jobs.map((j) => (
            <tr key={j.id}>
              <td>{JOB_TYPE_LABEL[j.job_type] ?? j.job_type}</td>
              <td className={s.error}>{j.last_error ?? '—'}</td>
              <td className={s.muted}>
                {new Date(j.updated_at).toLocaleString('pt-BR')}
              </td>
              <td>
                <button
                  type="button"
                  onClick={() => retry.mutate(j.id)}
                  disabled={retry.isPending}
                  className={s.btn}
                >
                  Tentar de novo
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
