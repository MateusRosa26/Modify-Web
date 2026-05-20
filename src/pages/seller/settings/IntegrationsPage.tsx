import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useNuvemshopIntegration } from '@hooks/seller/use-nuvemshop-integration';
import { useSellerProfile } from '@hooks/seller/use-seller-profile';
import { NuvemshopImportFlow } from '@components/nuvemshop/NuvemshopImportFlow';
import { supabase } from '@lib/supabase';
import './IntegrationsPage.css';

export const IntegrationsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { integration, isLoading, isConnected, startOAuth, disconnect, isDisconnecting } =
    useNuvemshopIntegration();
  const { sellerProfile } = useSellerProfile();
  const canConnect = sellerProfile?.approval_status === 'approved';

  const [connectLoading, setConnectLoading] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [alert, setAlert] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [backfillRunning, setBackfillRunning] = useState(false);
  const [backfillResult, setBackfillResult] = useState<{
    updated: number;
    skipped: number;
    errors: Array<{ ns_product_id: number; reason: string }>;
  } | null>(null);

  // Handle OAuth callback params on mount
  useEffect(() => {
    const connected = searchParams.get('connected');
    const errorParam = searchParams.get('error');

    if (connected === 'true') {
      setAlert({ type: 'success', text: 'Loja Nuvemshop conectada com sucesso!' });
      const next = new URLSearchParams(searchParams);
      next.delete('connected');
      setSearchParams(next, { replace: true });
    } else if (errorParam) {
      const messages: Record<string, string> = {
        access_denied: 'Você cancelou a conexão com a Nuvemshop.',
        invalid_state: 'Erro de segurança na conexão. Tente novamente.',
        token_exchange_failed: 'Falha ao obter credenciais da Nuvemshop. Tente novamente.',
      };
      setAlert({
        type: 'error',
        text: messages[errorParam] ?? `Erro ao conectar: ${errorParam}`,
      });
      const next = new URLSearchParams(searchParams);
      next.delete('error');
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleConnect = async () => {
    setConnectLoading(true);
    setConnectError(null);
    setAlert(null);
    try {
      const result = await startOAuth();
      if (result.connected) {
        setAlert({ type: 'success', text: 'Loja Nuvemshop conectada com sucesso!' });
      } else if (result.error) {
        const messages: Record<string, string> = {
          access_denied: 'Você cancelou a conexão com a Nuvemshop.',
          invalid_state: 'Erro de segurança na conexão. Tente novamente.',
          token_exchange_failed: 'Falha ao obter credenciais da Nuvemshop. Tente novamente.',
        };
        setConnectError(messages[result.error] ?? result.error);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao conectar. Tente novamente.';
      setConnectError(msg);
    } finally {
      setConnectLoading(false);
    }
  };

  const handleDisconnect = async () => {
    const confirmed = window.confirm(
      'Tem certeza que deseja desconectar sua loja Nuvemshop? Os produtos importados não serão removidos.'
    );
    if (!confirmed) return;

    try {
      await disconnect();
      setAlert({ type: 'success', text: 'Loja Nuvemshop desconectada.' });
    } catch {
      setAlert({ type: 'error', text: 'Erro ao desconectar. Tente novamente.' });
    }
  };

  const handleBackfill = async () => {
    if (!integration?.id) return;
    setBackfillRunning(true);
    setBackfillResult(null);
    setAlert(null);
    try {
      const { data, error } = await supabase.functions.invoke(
        'nuvemshop-backfill-variant-skus',
        { body: { integration_id: integration.id } },
      );
      if (error) throw error;
      setBackfillResult(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao sincronizar SKUs. Tente novamente.';
      setAlert({ type: 'error', text: msg });
    } finally {
      setBackfillRunning(false);
    }
  };

  const formatLastImport = (isoDate: string) => {
    const d = new Date(isoDate);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${day}/${month} às ${hours}:${minutes}`;
  };

  if (isLoading) {
    return (
      <div className="integrations-page">
        <p>Carregando...</p>
      </div>
    );
  }

  return (
    <div className="integrations-page">
      <h1 className="integrations-page__title">Integrações</h1>
      <p className="integrations-page__subtitle">
        Conecte plataformas externas para importar produtos e sincronizar seu catálogo.
      </p>

      {/* Nuvemshop Card */}
      <div className="integration-card">
        {/* Header */}
        <div className="integration-card__header">
          <div className="integration-card__header-left">
            <div className="integration-card__logo" aria-hidden="true">
              <span className="integration-card__logo-text">NS</span>
            </div>
            <div>
              <div className="integration-card__name">
                {isConnected && integration?.platform_store_name
                  ? integration.platform_store_name
                  : 'Nuvemshop'}
              </div>
              <div className="integration-card__platform">Plataforma de e-commerce</div>
            </div>
          </div>

          <span
            className={`integration-card__status integration-card__status--${isConnected ? 'connected' : 'disconnected'}`}
          >
            <span className="integration-card__status-dot" />
            {isConnected ? 'Conectada' : 'Desconectada'}
          </span>
        </div>

        {/* Body */}
        <div className="integration-card__body">
          {/* Alert from URL params or disconnect action */}
          {alert && (
            <div className={`integration-card__alert integration-card__alert--${alert.type}`}>
              <span className="integration-card__alert-icon">
                {alert.type === 'success' ? '✓' : '⚠'}
              </span>
              <span>{alert.text}</span>
            </div>
          )}

          {/* Inline connect error */}
          {connectError && (
            <div className="integration-card__alert integration-card__alert--error">
              <span className="integration-card__alert-icon">⚠</span>
              <span>{connectError}</span>
            </div>
          )}

          {isConnected ? (
            <>
              {/* Last import info */}
              {integration?.last_import_at && (
                <p className="integration-card__info">
                  <span className="integration-card__info-icon">🕐</span>
                  Última importação: {formatLastImport(integration.last_import_at)}
                </p>
              )}

              <div className="integration-card__actions">
                <button
                  type="button"
                  className="integration-card__btn integration-card__btn--primary"
                  onClick={() => setShowImport(true)}
                >
                  Importar Produtos
                </button>

                <Link
                  to="/vendedor/integracoes/nuvemshop"
                  className="integration-card__btn integration-card__btn--secondary"
                >
                  Sincronização de estoque
                </Link>

                <button
                  type="button"
                  className="integration-card__btn integration-card__btn--secondary"
                  onClick={handleBackfill}
                  disabled={backfillRunning}
                >
                  {backfillRunning ? 'Sincronizando SKUs...' : 'Re-sincronizar SKUs'}
                </button>

                {/* Disconnect */}
                <button
                  type="button"
                  className="integration-card__btn integration-card__btn--danger"
                  onClick={handleDisconnect}
                  disabled={isDisconnecting}
                >
                  {isDisconnecting ? 'Desconectando...' : 'Desconectar'}
                </button>
              </div>

              {/* Backfill result inline feedback */}
              {backfillResult && (
                <div
                  className={`integration-card__alert integration-card__alert--${backfillResult.errors.length > 0 ? 'error' : 'success'}`}
                >
                  <span className="integration-card__alert-icon">
                    {backfillResult.errors.length > 0 ? '⚠' : '✓'}
                  </span>
                  <span>
                    {backfillResult.updated} SKU{backfillResult.updated !== 1 ? 's' : ''} atualizados,{' '}
                    {backfillResult.skipped} já estavam OK
                    {backfillResult.errors.length > 0
                      ? ` — ${backfillResult.errors.length} erro${backfillResult.errors.length !== 1 ? 's' : ''}`
                      : ''}
                  </span>
                </div>
              )}
            </>
          ) : !canConnect ? (
            <div className="integration-card__alert integration-card__alert--warning">
              <span className="integration-card__alert-icon">⏳</span>
              <span>A integração com a Nuvemshop fica disponível após a aprovação da loja.</span>
            </div>
          ) : (
            <>
              <p className="integration-card__description">
                Conecte sua loja Nuvemshop e importe seus produtos em minutos.
              </p>

              <div className="integration-card__actions">
                <button
                  type="button"
                  className="integration-card__btn integration-card__btn--primary"
                  onClick={handleConnect}
                  disabled={connectLoading}
                >
                  {connectLoading ? 'Conectando...' : 'Conectar Nuvemshop'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {showImport && <NuvemshopImportFlow onClose={() => setShowImport(false)} />}
    </div>
  );
};
