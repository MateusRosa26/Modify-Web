import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useSellerProfile } from '@hooks/seller/use-seller-profile';
import { useSellerPersonalData } from '@hooks/seller/use-seller-personal-data';
import { supabase } from '@lib/supabase';
import {
  FiArrowLeft, FiAlertTriangle, FiTruck, FiCheck,
  FiMapPin, FiEdit2, FiChevronDown, FiChevronUp,
  FiExternalLink, FiRefreshCw,
  FiPackage, FiInfo,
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

  { label: 'Via Brasil', value: 'via brasil' },
] as const;

// Transportadoras que exigem deposito em agencia
const DEPOSIT_CARRIERS = ['correios', 'jadlog', 'loggi', 'azul cargo', 'latam cargo', 'j&t express', 'buslog'] as const;

// Transportadoras que oferecem coleta no endereco
const PICKUP_CARRIERS = ['sequoia', 'via brasil', 'loggi'] as const;

// Labels customizados para a secao de coleta
const PICKUP_LABELS: Record<string, string> = {
  loggi: 'Loggi Coleta',
};

// Copy descritivo por transportadora (deposito)
const DEPOSIT_DESCRIPTIONS: Record<string, string> = {
  correios: 'Leve o pacote até qualquer agência dos Correios',
  jadlog: 'Leve o pacote até a filial da Jadlog mais próxima',
  loggi: 'Leve o pacote até um ponto Loggi ou Pegaki',
  'azul cargo': 'Leve o pacote aberto (sem lacrar) até a unidade da Azul Cargo para inspeção de segurança',
  'latam cargo': 'Leve o pacote até o terminal de carga da LATAM no aeroporto',
  'j&t express': 'Leve o pacote até uma unidade J&T ou ponto parceiro Pegaki',
  buslog: 'Leve o pacote até a unidade Buslog designada',
};

// Copy detalhado por transportadora (coleta)
const PICKUP_COPY: Record<string, { title: string; bullets: string[] }> = {
  sequoia: {
    title: 'Coleta automática e gratuita',
    bullets: [
      'Ao imprimir a etiqueta pelo Melhor Envio, a coleta é agendada automaticamente',
      'Etiqueta impressa antes das 11h: coleta no mesmo dia, até as 20h',
      'Etiqueta impressa após as 11h: coleta no próximo dia útil',
      'São feitas até 3 tentativas de coleta em dias úteis consecutivos',
      'Tenha o pacote pronto e identificado com a etiqueta antes do horário de coleta',
      'Requer CNPJ e Nota Fiscal (não aceita declaração de conteúdo)',
    ],
  },
  'via brasil': {
    title: 'Coleta automática e gratuita',
    bullets: [
      'Ao imprimir a etiqueta pelo Melhor Envio, a coleta é agendada automaticamente para o próximo dia útil',
      'São feitas até 3 tentativas de coleta em dias úteis consecutivos',
      'Tenha o pacote pronto e identificado com a etiqueta antes do horário de coleta',
      'Se as 3 tentativas falharem, a etiqueta é cancelada',
    ],
  },
  loggi: {
    title: 'Coleta automática e gratuita (Loggi Coleta)',
    bullets: [
      'Ao imprimir a etiqueta com o serviço Loggi Coleta, a coleta é agendada automaticamente',
      'Etiqueta impressa antes das 11h: coleta entre 13h e 18h do mesmo dia',
      'Etiqueta impressa após as 11h: coleta no próximo dia útil',
      'São feitas até 3 tentativas de coleta em dias úteis consecutivos',
      'Tenha o pacote pronto e identificado com a etiqueta antes do horário de coleta',
    ],
  },
};

interface FreightService {
  carrier: string;
  carrier_label: string;
  service_name: string;
  price: number;
  delivery_days: { min: number; max: number };
  has_pickup: boolean;
}

interface FreightSimulation {
  destination_cep: string;
  destination_label: string;
  package_description: string;
  services: FreightService[];
}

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
  pickup_available?: Record<string, boolean>;
  freight_simulation?: FreightSimulation;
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
      const validKeys = new Set<string>(CARRIERS.map(c => c.value));
      setBlocked(new Set(sellerProfile.blocked_carriers.filter((k: string) => validKeys.has(k))));
    }
  }, [sellerProfile?.blocked_carriers]);

  const enabledCount = CARRIERS.filter(c => !blocked.has(c.value)).length;

  const handleToggle = (carrierValue: string) => {
    setBlocked(prev => {
      const next = new Set(prev);
      if (next.has(carrierValue)) {
        next.delete(carrierValue);
      } else {
        const currentEnabled = CARRIERS.filter(c => !prev.has(c.value)).length;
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

  // Agrupar servicos da simulacao por carrier + adicionar carriers sem dados
  const buildTableRows = () => {
    const services = nearbyAgencies?.freight_simulation?.services ?? [];
    const carriersWithServices = new Set(services.map(s => s.carrier));

    // Servicos agrupados por carrier (mantém ordem por preço que já vem da API)
    const rows: Array<FreightService & { isFirstOfGroup: boolean; groupSize: number }> = [];
    let currentCarrier = '';
    let groupStart = 0;

    services.forEach((svc) => {
      if (svc.carrier !== currentCarrier) {
        // Anotar tamanho do grupo anterior
        if (rows.length > 0 && groupStart < rows.length) {
          rows[groupStart].groupSize = rows.length - groupStart;
        }
        currentCarrier = svc.carrier;
        groupStart = rows.length;
        rows.push({ ...svc, isFirstOfGroup: true, groupSize: 1 });
      } else {
        rows.push({ ...svc, isFirstOfGroup: false, groupSize: 0 });
      }
    });
    // Finalizar último grupo
    if (rows.length > 0 && groupStart < rows.length) {
      rows[groupStart].groupSize = rows.length - groupStart;
    }

    // Carriers sem dados de simulação — adicionar linhas placeholder
    const missingCarriers = CARRIERS.filter(c => !carriersWithServices.has(c.value));

    return { rows, missingCarriers };
  };

  // Determinar badge para cada carrier na seção Pontos de Entrega
  const getCarrierBadge = (carrierKey: string): { text: string; type: 'deposit' | 'pickup' | 'both' | 'unavailable' } => {
    const hasAgencies = (nearbyAgencies?.carriers[carrierKey]?.agencies?.length ?? 0) > 0;
    const isPickupCarrier = (PICKUP_CARRIERS as readonly string[]).includes(carrierKey);
    const pickupAvailable = nearbyAgencies?.pickup_available?.[carrierKey] ?? false;

    if (hasAgencies && isPickupCarrier && pickupAvailable) {
      return { text: 'Depósito + Coleta', type: 'both' };
    }
    if (isPickupCarrier && pickupAvailable) {
      return { text: 'Coleta disponível', type: 'pickup' };
    }
    if (isPickupCarrier && !pickupAvailable) {
      return { text: 'Coleta indisponível no seu CEP', type: 'unavailable' };
    }
    return { text: 'Depósito em agência', type: 'deposit' };
  };

  // Coleta copy resumido
  const getPickupSummary = (carrierKey: string): string => {
    switch (carrierKey) {
      case 'sequoia':
        return 'Coleta automática e gratuita. Etiqueta antes das 11h = coleta no mesmo dia. 3 tentativas. Requer CNPJ e NF.';
      case 'via brasil':
        return 'Coleta automática e gratuita. Agendada pro próximo dia útil. 3 tentativas.';
      case 'loggi':
        return 'Coleta automática e gratuita. Etiqueta antes das 11h = coleta 13h-18h. 3 tentativas.';
      default:
        return '';
    }
  };

  // Estado para expandir detalhes de coleta
  const [expandedPickupDetails, setExpandedPickupDetails] = useState<string | null>(null);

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

  const { rows: tableRows, missingCarriers } = nearbyAgencies?.freight_simulation
    ? buildTableRows()
    : { rows: [], missingCarriers: [...CARRIERS] };

  // Ordem dos carriers na secao de pontos de entrega: mesma ordem da tabela de simulação
  // Se tem simulação, usa a ordem dos services (por preço). Senão, usa CARRIERS.
  const ALL_CARRIERS_ORDERED = (() => {
    const services = nearbyAgencies?.freight_simulation?.services ?? [];
    const seen = new Set<string>();
    const ordered: string[] = [];
    // Primeiro: carriers na ordem que aparecem na simulação
    for (const svc of services) {
      if (!seen.has(svc.carrier)) {
        seen.add(svc.carrier);
        ordered.push(svc.carrier);
      }
    }
    // Depois: carriers que não apareceram na simulação
    for (const c of CARRIERS) {
      if (!seen.has(c.value)) {
        ordered.push(c.value);
      }
    }
    return ordered;
  })();

  return (
    <div className={s['shipping-page']}>
      {/* Header */}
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

      {/* Seu Endereço */}
      <div className={s['pickup-card']}>
        <div className={s['pickup-card-header']}>
          <div className={s['pickup-title-group']}>
            <FiMapPin className={s['pickup-icon']} />
            <h2>Seu Endereço</h2>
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
              <p>Nenhum endereço cadastrado.</p>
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

      {/* Seção 2 — Transportadoras (simulador + toggles integrados) */}
      <div className={s['shipping-card']}>
        <div className={s['shipping-card-header']}>
          <h2>Transportadoras</h2>
          <div className={s['carrier-header-actions']}>
            <span className={s['shipping-card-count']}>{enabledCount} habilitadas</span>
            {nearbyAgencies && (
              <button
                className={s['pickup-edit-btn']}
                onClick={fetchAgenciesOnDemand}
                disabled={isFetchingAgencies}
                title="Atualizar dados"
              >
                <FiRefreshCw className={isFetchingAgencies ? s['spinning'] : ''} />
              </button>
            )}
            <button
              className={s['btn-save']}
              onClick={handleSave}
              disabled={isUpdating}
            >
              {isUpdating ? 'Salvando...' : 'Salvar Preferências'}
            </button>
          </div>
        </div>

        {/* Tabela integrada com simulador + toggles */}
        {tableRows.length > 0 ? (
          <>
            <div className={s['simulator-body']}>
              <p className={s['simulator-description']}>
                Compare preços e prazos para decidir quais transportadoras ativar.
                Estimativa para um pacote padrão (500g, 15x15x15cm) enviado para São Paulo, SP.
                Valores reais variam conforme peso, dimensões e destino.
              </p>
            </div>
            <div className={s['simulator-table-wrapper']}>
              <table className={s['simulator-table']}>
                <thead>
                  <tr>
                    <th>Transportadora</th>
                    <th>Serviço</th>
                    <th>Preço</th>
                    <th>Prazo</th>
                    <th>Coleta</th>
                    <th className={s['th-toggle']}>Ativa</th>
                  </tr>
                </thead>
                <tbody>
                  {tableRows.map((svc, idx) => {
                    const isEnabled = !blocked.has(svc.carrier);
                    const isLastEnabled = isEnabled && enabledCount <= 1;
                    return (
                      <tr key={idx} className={!isEnabled ? s['simulator-row--disabled'] : ''}>
                        {svc.isFirstOfGroup && (
                          <td rowSpan={svc.groupSize} className={s['td-carrier']}>
                            {svc.carrier_label}
                          </td>
                        )}
                        <td>{svc.service_name}</td>
                        <td>R$ {svc.price.toFixed(2).replace('.', ',')}</td>
                        <td>
                          {svc.delivery_days.min === svc.delivery_days.max
                            ? `${svc.delivery_days.min} dias`
                            : `${svc.delivery_days.min}-${svc.delivery_days.max} dias`}
                        </td>
                        <td>{svc.has_pickup ? 'Sim' : ''}</td>
                        {svc.isFirstOfGroup && (
                          <td rowSpan={svc.groupSize} className={s['td-toggle']}>
                            <button
                              type="button"
                              className={`${s['toggle']}${isEnabled ? ` ${s['toggle--on']}` : ''}${isLastEnabled ? ` ${s['toggle--locked']}` : ''}`}
                              onClick={() => handleToggle(svc.carrier)}
                              disabled={isLastEnabled}
                              title={isLastEnabled ? 'Mantenha ao menos uma transportadora ativa' : ''}
                              aria-label={`${isEnabled ? 'Desabilitar' : 'Habilitar'} ${svc.carrier_label}`}
                            >
                              <span className={s['toggle-knob']} />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                  {/* Carriers sem dados de simulação */}
                  {missingCarriers.map((carrier) => {
                    const isEnabled = !blocked.has(carrier.value);
                    const isLastEnabled = isEnabled && enabledCount <= 1;
                    return (
                      <tr key={carrier.value} className={!isEnabled ? s['simulator-row--disabled'] : ''}>
                        <td className={s['td-carrier']}>{carrier.label}</td>
                        <td className={s['td-muted']}>{'\u2014'}</td>
                        <td className={s['td-muted']}>{'\u2014'}</td>
                        <td className={s['td-muted']}>{'\u2014'}</td>
                        <td>{nearbyAgencies?.pickup_available?.[carrier.value] ? 'Sim' : ''}</td>
                        <td className={s['td-toggle']}>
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
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          /* Fallback: grid de toggles sem dados de simulação */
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
        )}

        {/* Nota sutil sobre bloqueio */}
        <div className={s['shipping-card-footer']}>
          <span className={s['carrier-note']}>
            <FiInfo /> Bloquear muitas transportadoras pode limitar as opções de frete dos compradores.
          </span>
        </div>
      </div>

      {/* Loading */}
      {personalData?.address && (isLoadingAgencies || isFetchingAgencies) && !nearbyAgencies && (
        <div className={s['agencies-section']}>
          <div className={s['agencies-loading']}>
            <div className="loading-spinner" />
            <span>Buscando informações de transportadoras...</span>
          </div>
        </div>
      )}

      {/* Seção 3 — Pontos de Entrega (depósito + coleta unificados) */}
      {personalData?.address && nearbyAgencies?.carriers && (
        <div className={s['agencies-section']}>
          <div className={s['agencies-section-header']}>
            <div className={s['pickup-title-group']}>
              <FiPackage className={s['pickup-icon']} />
              <h2>Pontos de Entrega</h2>
            </div>
            <div className={s['agencies-header-actions']}>
              <span className={s['agencies-hint']}>
                Como despachar seus pacotes por cada transportadora
              </span>
            </div>
          </div>

          <div className={s['agencies-list']}>
            {ALL_CARRIERS_ORDERED.map((carrierKey) => {
              const carrier = CARRIERS.find(c => c.value === carrierKey);
              const data = nearbyAgencies.carriers[carrierKey];
              if (!carrier) return null;
              const isExpanded = expandedCarrier === carrierKey;
              const isEnabled = !blocked.has(carrierKey);
              const badge = getCarrierBadge(carrierKey);
              const isDepositCarrier = (DEPOSIT_CARRIERS as readonly string[]).includes(carrierKey);
              const isPickupCarrier = (PICKUP_CARRIERS as readonly string[]).includes(carrierKey);
              const pickupAvailable = nearbyAgencies.pickup_available?.[carrierKey] ?? false;
              const pickupCopy = PICKUP_COPY[carrierKey];
              const depositDescription = DEPOSIT_DESCRIPTIONS[carrierKey];

              return (
                <div
                  key={carrierKey}
                  className={`${s['agency-carrier']}${!isEnabled ? ` ${s['agency-carrier--disabled']}` : ''}`}
                >
                  <button
                    className={s['agency-carrier-header']}
                    onClick={() => setExpandedCarrier(isExpanded ? null : carrierKey)}
                    type="button"
                  >
                    <div className={s['agency-carrier-info']}>
                      <span className={s['agency-carrier-name']}>{carrier.label}</span>
                      <div className={s['agency-carrier-meta']}>
                        <span className={s[`carrier-badge--${badge.type}`]}>{badge.text}</span>
                        {data && data.agencies.length > 0 && (
                          <span className={s['agency-carrier-count']}>
                            {data.agencies.length} ponto{data.agencies.length > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>
                    </div>
                    {isExpanded ? <FiChevronUp /> : <FiChevronDown />}
                  </button>

                  {isExpanded && (
                    <div className={s['agency-carrier-body']}>
                      {/* Bloco de depósito */}
                      {isDepositCarrier && (
                        <>
                          {depositDescription && (
                            <p className={s['agency-description']}>{depositDescription}</p>
                          )}

                          {data && data.agencies.length > 0 ? (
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
                          ) : data ? (
                            <p className={s['agency-no-results']}>
                              Pontos de depósito não disponíveis automaticamente. Use os links abaixo para encontrar o ponto mais próximo.
                            </p>
                          ) : null}

                          {data && (
                            <div className={s['agency-links']}>
                              <a href={data.maps_search_url} target="_blank" rel="noopener noreferrer" className={s['agency-link']}>
                                <FiMapPin /> Ver no Google Maps
                              </a>
                              <a href={data.fallback_url} target="_blank" rel="noopener noreferrer" className={s['agency-link']}>
                                <FiExternalLink /> {data.fallback_label}
                              </a>
                            </div>
                          )}
                        </>
                      )}

                      {/* Bloco de coleta */}
                      {isPickupCarrier && pickupCopy && (
                        <div className={isDepositCarrier ? s['pickup-block-separator'] : undefined}>
                          {isDepositCarrier && <p className={s['pickup-block-label']}>Coleta:</p>}

                          {!pickupAvailable && (
                            <p className={s['pickup-unavailable-note']}>
                              {isDepositCarrier
                                ? `${PICKUP_LABELS[carrierKey] ?? carrier.label} não está disponível na sua região no momento.`
                                : 'Coleta não disponível na sua região no momento.'}
                            </p>
                          )}

                          <p className={s['pickup-summary']}>{getPickupSummary(carrierKey)}</p>
                          <button
                            className={s['pickup-details-toggle']}
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedPickupDetails(expandedPickupDetails === carrierKey ? null : carrierKey);
                            }}
                            type="button"
                          >
                            {expandedPickupDetails === carrierKey ? 'Ocultar detalhes' : 'Ver detalhes completos'}
                            {expandedPickupDetails === carrierKey ? <FiChevronUp /> : <FiChevronDown />}
                          </button>
                          {expandedPickupDetails === carrierKey && (
                            <div className={s['pickup-carrier-body']}>
                              <p className={s['pickup-carrier-title']}>{pickupCopy.title}</p>
                              <ul className={s['pickup-carrier-bullets']}>
                                {pickupCopy.bullets.map((bullet, idx) => (
                                  <li key={idx}>{bullet}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
