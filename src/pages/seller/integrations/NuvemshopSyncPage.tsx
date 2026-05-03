import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuth } from '@hooks/auth';
import { useNuvemshopSyncStatus } from '@hooks/seller/use-nuvemshop-sync-status';
import { FailedJobsList } from '@components/seller/integrations/FailedJobsList';
import { UnmappableProductsList } from '@components/seller/integrations/UnmappableProductsList';
import s from './NuvemshopSyncPage.module.css';

interface NsIntegration {
  id: string;
  sync_enabled: boolean;
  is_active: boolean;
  platform_store_name: string | null;
}

export const NuvemshopSyncPage: React.FC = () => {
  const { user } = useAuth();
  const qc = useQueryClient();

  const integrationQuery = useQuery<NsIntegration | null>({
    queryKey: ['ns-integration', user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data: profile } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user!.id)
        .maybeSingle();
      if (!profile) return null;
      const { data } = await supabase
        .from('seller_integrations')
        .select('id, sync_enabled, is_active, platform_store_name')
        .eq('seller_id', profile.id)
        .eq('platform', 'nuvemshop')
        .maybeSingle();
      return (data as NsIntegration | null) ?? null;
    },
  });

  const integration = integrationQuery.data ?? null;
  const status = useNuvemshopSyncStatus(integration?.id ?? null);

  const toggleSync = useMutation({
    mutationFn: async (enabled: boolean) => {
      if (!integration) throw new Error('no_integration');
      const { error } = await supabase
        .from('seller_integrations')
        .update({ sync_enabled: enabled })
        .eq('id', integration.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ns-integration'] });
      qc.invalidateQueries({ queryKey: ['nuvemshop-sync-status'] });
    },
  });

  if (integrationQuery.isLoading) {
    return <div className={s.loading}>Carregando...</div>;
  }

  if (!integration) {
    return (
      <div className={s.empty}>
        <h1>Sincronização Nuvemshop</h1>
        <p>
          Você ainda não conectou sua loja Nuvemshop. Acesse a página de
          integrações para conectar.
        </p>
      </div>
    );
  }

  const lastSyncLabel = status.data?.lastSyncAt
    ? new Date(status.data.lastSyncAt).toLocaleString('pt-BR')
    : 'nunca';

  return (
    <div className={s.page}>
      <header className={s.header}>
        <h1>Sincronização Nuvemshop</h1>
        {integration.platform_store_name && (
          <p className={s.storeName}>Loja: {integration.platform_store_name}</p>
        )}
      </header>

      <section className={s.toggleSection}>
        <label className={s.toggleLabel}>
          <input
            type="checkbox"
            checked={integration.sync_enabled}
            onChange={(e) => toggleSync.mutate(e.target.checked)}
            disabled={!integration.is_active || toggleSync.isPending}
          />
          <span>
            {integration.sync_enabled
              ? 'Sincronização de estoque ATIVA'
              : 'Sincronização de estoque DESATIVADA'}
          </span>
        </label>
        {!integration.is_active && (
          <p className={s.warning}>
            Integração desconectada. Reconecte para ativar a sincronização.
          </p>
        )}
        <p className={s.help}>
          Quando ativada, mudanças de estoque no Modify são empurradas para a
          Nuvemshop em até 1 minuto, e vendas na Nuvemshop reduzem o estoque
          aqui automaticamente.
        </p>
      </section>

      {status.data && (
        <section className={s.status}>
          <div className={s.metric}>
            <span className={s.metricLabel}>Pendentes</span>
            <strong>{status.data.pending}</strong>
          </div>
          <div className={s.metric}>
            <span className={s.metricLabel}>Falhados</span>
            <strong className={status.data.failed > 0 ? s.failed : ''}>
              {status.data.failed}
            </strong>
          </div>
          <div className={s.metric}>
            <span className={s.metricLabel}>Para reconectar</span>
            <strong className={status.data.unmappableCount > 0 ? s.warningText : ''}>
              {status.data.unmappableCount}
            </strong>
          </div>
          <div className={s.metric}>
            <span className={s.metricLabel}>Última sincronização</span>
            <strong>{lastSyncLabel}</strong>
          </div>
        </section>
      )}

      {integration.id && (
        <>
          <section className={s.subsection}>
            <h2>Jobs com falha</h2>
            <FailedJobsList integrationId={integration.id} />
          </section>

          <section className={s.subsection}>
            <h2>Produtos para reconectar</h2>
            <UnmappableProductsList integrationId={integration.id} />
          </section>
        </>
      )}
    </div>
  );
};
