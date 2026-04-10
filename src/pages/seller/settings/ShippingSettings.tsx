import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useSellerProfile } from '@hooks/seller/use-seller-profile';
import { useSellerPersonalData } from '@hooks/seller/use-seller-personal-data';
import { supabase } from '@lib/supabase';
import {
  FiArrowLeft, FiAlertTriangle, FiTruck, FiCheck,
  FiMapPin, FiEdit2, FiChevronDown, FiChevronUp,
  FiExternalLink, FiNavigation, FiRefreshCw,
} from 'react-icons/fi';
import s from './ShippingSettings.module.css';

const CARRIERS = [
  { label: 'Correios', value: 'correios' },
  { label: 'Jadlog', value: 'jadlog' },
  { label: 'Loggi', value: 'loggi' },
  { label: 'Azul Cargo', value: 'azul cargo' },
  { label: 'LATAM Cargo', value: 'latam cargo' },
  { label: 'Sequoia', value: 'sequoia' },
  { label: 'J&T Express', value: 'j&t express' },
  { label: 'Buslog', value: 'buslog' },
  { label: 'TNT', value: 'tnt' },
  { label: 'Via Brasil', value: 'via brasil' },
] as const;

interface NormalizedAgency {
  name: string;
  address: string;
  city: string;
  state: string;
  postal_code: string;
  phone?: string;
}

interface CarrierData {
  agencies: NormalizedAgency[];
  fallback_url: string;
  fallback_label: string;
  maps_search_url: string;
}

interface NearbyAgencies {
  fetched_at: string;
  origin_cep: string;
  carriers: Record<string, CarrierData>;
}

export const ShippingSettings: React.FC = () => {
  const navigate = useNavigate();
  const { sellerProfile, isLoading, updateSellerProfileAsync, isUpdating } = useSellerProfile();
  const { personalData, isLoading: isLoadingAddress } = useSellerPersonalData();
  const [blocked, setBlocked] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Agencias do banco (cached)
  const {
    data: nearbyAgencies,
    isLoading: isLoadingAgencies,
    refetch: refetchAgencies,
  } = useQuery<NearbyAgencies | null>({
    queryKey: ['seller-nearby-agencies', sellerProfile?.id],
    queryFn: async () => {
      if (!sellerProfile?.id) return null;
      const { data, error } = await supabase
        .from('seller_addresses')
        .select('nearby_agencies')
        .eq('seller_id', sellerProfile.id)
        .eq('is_default', true)
        .eq('is_active', true)
        .maybeSingle();
      if (error) throw error;
      return (data?.nearby_agencies as NearbyAgencies) ?? null;
    },
    enabled: !!sellerProfile?.id,
    staleTime: 10 * 60 * 1000,
  });

  const [expandedCarrier, setExpandedCarrier] = useState<string | null>(null);
  const [isFetchingAgencies, setIsFetchingAgencies] = useState(false);
  const autoFetchAttemptedRef = useRef(false);

  // Detect stale CEP
  const currentCep = personalData?.address?.postal_code?.replace(/\D/g, '') ?? '';
  const isStale = nearbyAgencies != null && currentCep && nearbyAgencies.origin_cep !== currentCep;

  // Reset auto-fetch flag when CEP changes
  useEffect(() => {
    autoFetchAttemptedRef.current = false;
  }, [currentCep]);

  // On-demand fetch (fallback or manual refresh)
  const fetchAgenciesOnDemand = useCallback(async () => {
    if (!personalData?.address?.postal_code) return;
    setIsFetchingAgencies(true);
    try {
      const cep = personalData.address.postal_code.replace(/\D/g, '');
      const { error } = await supabase.functions.invoke('me-carrier-agencies', {
        body: { postal_code: cep },
      });
      if (error) throw error;
      await refetchAgencies();
    } catch (err) {
      console.error('Erro ao buscar agencias sob demanda:', err);
    } finally {
      setIsFetchingAgencies(false);
    }
  }, [personalData?.address?.postal_code, refetchAgencies]);

  // Auto-fetch if no data (or stale) — single attempt only
  useEffect(() => {
    if (
      !isLoadingAddress &&
      !isLoadingAgencies &&
      personalData?.address &&
      (nearbyAgencies === null || isStale) &&
      !isFetchingAgencies &&
      !autoFetchAttemptedRef.current
    ) {
      autoFetchAttemptedRef.current = true;
      fetchAgenciesOnDemand();
    }
  }, [isLoadingAddress, isLoadingAgencies, personalData?.address, nearbyAgencies, isStale, isFetchingAgencies, fetchAgenciesOnDemand]);

  const formatCep = (cep: string) =>
    cep.replace(/\D/g, '').replace(/^(\d{5})(\d{3})$/, '$1-$2');

  useEffect(() => {
    if (sellerProfile?.blocked_carriers) {
      setBlocked(new Set(sellerProfile.blocked_carriers));
    }
  }, [sellerProfile?.blocked_carriers]);

  const enabledCount = CARRIERS.length - blocked.size;

  const handleToggle = (carrierValue: string) => {
    setBlocked(prev => {
      const next = new Set(prev);
      if (next.has(carrierValue)) {
        next.delete(carrierValue);
      } else {
        const currentEnabled = CARRIERS.length - prev.size;
        if (currentEnabled <= 1) return prev;
        next.add(carrierValue);
      }
      return next;
    });
    setMessage(null);
  };

  const handleSave = async () => {
    try {
      await updateSellerProfileAsync({ blocked_carriers: Array.from(blocked) });
      setMessage({ type: 'success', text: 'Preferências de frete salvas com sucesso!' });
    } catch {
      setMessage({ type: 'error', text: 'Erro ao salvar preferências. Tente novamente.' });
    }
  };

  if (isLoading) {
    return (
      <div className={s['shipping-page']}>
        <div className={s['shipping-loading']}>
          <div className="loading-spinner"></div>
          <h2>Carregando configurações...</h2>
        </div>
      </div>
    );
  }

  return (
    <div className={s['shipping-page']}>
      {/* Header — mesmo padrão das outras páginas do vendedor */}
      <div className={s['shipping-header']}>
        <button className="btn-back" onClick={() => navigate('/vendedor')}>
          <FiArrowLeft /> Voltar
        </button>
        <div className="header-content">
          <div className="header-title-group">
            <h1>Configurações de Frete</h1>
            <p className={s['shipping-header-subtitle']}>
              Gerencie as transportadoras aceitas para envio dos seus pedidos
            </p>
          </div>
        </div>
        <div className={s['shipping-stats']}>
          <span className={s['shipping-stat']}>
            <FiTruck /> {enabledCount}/{CARRIERS.length} ativas
          </span>
        </div>
      </div>

      {/* Alerta */}
      <div className={s['shipping-alert']}>
        <FiAlertTriangle className={s['shipping-alert-icon']} />
        <span>Bloquear muitas transportadoras pode fazer com que alguns compradores não tenham opção de frete disponível.</span>
      </div>

      {/* Local de Coleta */}
      <div className={s['pickup-card']}>
        <div className={s['pickup-card-header']}>
          <div className={s['pickup-title-group']}>
            <FiMapPin className={s['pickup-icon']} />
            <h2>Local de Coleta</h2>
          </div>
          <button
            className={s['pickup-edit-btn']}
            onClick={() => navigate('/vendedor/configuracoes/dados-pessoais')}
            title="Editar endereço"
          >
            <FiEdit2 /> Editar
          </button>
        </div>
        <div className={s['pickup-body']}>
          {isLoadingAddress ? (
            <p className={s['pickup-loading']}>Carregando endereço...</p>
          ) : personalData?.address ? (
            <>
              <p className={s['pickup-address']}>
                {personalData.address.street_address}
                {personalData.address.address_line_2 && `, ${personalData.address.address_line_2}`}
              </p>
              <p className={s['pickup-city']}>
                {personalData.address.city}
                {personalData.address.state && ` — ${personalData.address.state}`}
                {personalData.address.postal_code && ` • CEP ${personalData.address.postal_code.replace(/^(\d{5})(\d{3})$/, '$1-$2')}`}
              </p>
            </>
          ) : (
            <div className={s['pickup-empty']}>
              <p>Nenhum endereço de coleta cadastrado.</p>
              <button
                className={s['pickup-add-btn']}
                onClick={() => navigate('/vendedor/configuracoes/dados-pessoais')}
              >
                Cadastrar endereço
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mensagem de feedback */}
      {message && (
        <div className={`${s['shipping-msg']} ${s[`shipping-msg--${message.type}`]}`}>
          {message.type === 'success' && <FiCheck className={s['shipping-msg-icon']} />}
          {message.type === 'error' && <FiAlertTriangle className={s['shipping-msg-icon']} />}
          {message.text}
        </div>
      )}

      {/* Lista de transportadoras */}
      <div className={s['shipping-card']}>
        <div className={s['shipping-card-header']}>
          <h2>Transportadoras</h2>
          <span className={s['shipping-card-count']}>{enabledCount} habilitadas</span>
        </div>
        <div className={s['carrier-list']}>
          {CARRIERS.map(carrier => {
            const isEnabled = !blocked.has(carrier.value);
            const isLastEnabled = isEnabled && enabledCount <= 1;
            return (
              <div
                key={carrier.value}
                className={`${s['carrier-row']}${!isEnabled ? ` ${s['carrier-row--off']}` : ''}`}
              >
                <span className={s['carrier-name']}>{carrier.label}</span>
                <button
                  type="button"
                  className={`${s['toggle']}${isEnabled ? ` ${s['toggle--on']}` : ''}${isLastEnabled ? ` ${s['toggle--locked']}` : ''}`}
                  onClick={() => handleToggle(carrier.value)}
                  disabled={isLastEnabled}
                  title={isLastEnabled ? 'Mantenha ao menos uma transportadora ativa' : ''}
                  aria-label={`${isEnabled ? 'Desabilitar' : 'Habilitar'} ${carrier.label}`}
                >
                  <span className={s['toggle-knob']} />
                </button>
              </div>
            );
          })}
        </div>

        {/* Botão salvar dentro do card */}
        <div className={s['shipping-card-footer']}>
          <button
            className={s['btn-save']}
            onClick={handleSave}
            disabled={isUpdating}
          >
            {isUpdating ? 'Salvando...' : 'Salvar Preferências'}
          </button>
        </div>
      </div>

      {/* Pontos de Depósito por Transportadora */}
      {personalData?.address && (
        <div className={s['agencies-section']}>
          <div className={s['agencies-section-header']}>
            <div className={s['pickup-title-group']}>
              <FiNavigation className={s['pickup-icon']} />
              <h2>Pontos de Depósito</h2>
            </div>
            <div className={s['agencies-header-actions']}>
              <span className={s['agencies-hint']}>
                Locais próximos ao seu endereço para despachar pacotes
              </span>
              {nearbyAgencies && (
                <button
                  className={s['pickup-edit-btn']}
                  onClick={fetchAgenciesOnDemand}
                  disabled={isFetchingAgencies}
                  title="Atualizar pontos de depósito"
                >
                  <FiRefreshCw className={isFetchingAgencies ? s['spinning'] : ''} />
                  Atualizar
                </button>
              )}
            </div>
          </div>

          {(isLoadingAgencies || isFetchingAgencies) && !nearbyAgencies && (
            <div className={s['agencies-loading']}>
              <div className="loading-spinner" />
              <span>Buscando pontos de depósito...</span>
            </div>
          )}

          {nearbyAgencies?.carriers && (
            <div className={s['agencies-list']}>
              {CARRIERS.map((carrier) => {
                const data = nearbyAgencies.carriers[carrier.value];
                if (!data) return null;
                const isExpanded = expandedCarrier === carrier.value;
                const isEnabled = !blocked.has(carrier.value);
                return (
                  <div
                    key={carrier.value}
                    className={`${s['agency-carrier']}${!isEnabled ? ` ${s['agency-carrier--disabled']}` : ''}`}
                  >
                    <button
                      className={s['agency-carrier-header']}
                      onClick={() => setExpandedCarrier(isExpanded ? null : carrier.value)}
                      type="button"
                    >
                      <div className={s['agency-carrier-info']}>
                        <span className={s['agency-carrier-name']}>{carrier.label}</span>
                        <span className={s['agency-carrier-count']}>
                          {data.agencies.length > 0
                            ? `${data.agencies.length} ponto${data.agencies.length > 1 ? 's' : ''} encontrado${data.agencies.length > 1 ? 's' : ''}`
                            : 'Buscar pontos manualmente'}
                        </span>
                      </div>
                      {isExpanded ? <FiChevronUp /> : <FiChevronDown />}
                    </button>

                    {isExpanded && (
                      <div className={s['agency-carrier-body']}>
                        {data.agencies.length > 0 ? (
                          <ul className={s['agency-items']}>
                            {data.agencies.map((agency, idx) => (
                              <li key={idx} className={s['agency-item']}>
                                <span className={s['agency-name']}>{agency.name}</span>
                                <span className={s['agency-addr']}>
                                  {agency.address}
                                  {agency.city && ` \u2014 ${agency.city}`}
                                  {agency.state && `/${agency.state}`}
                                  {agency.postal_code && ` \u2022 CEP ${formatCep(agency.postal_code)}`}
                                </span>
                                {agency.phone && !/^0+$/.test(agency.phone) && (
                                  <span className={s['agency-phone']}>{agency.phone}</span>
                                )}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className={s['agency-no-results']}>
                            Pontos de depósito não disponíveis automaticamente. Use os links abaixo para encontrar o ponto mais próximo.
                          </p>
                        )}

                        <div className={s['agency-links']}>
                          <a
                            href={data.maps_search_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={s['agency-link']}
                          >
                            <FiMapPin /> Ver no Google Maps
                          </a>
                          <a
                            href={data.fallback_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={s['agency-link']}
                          >
                            <FiExternalLink /> {data.fallback_label}
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
