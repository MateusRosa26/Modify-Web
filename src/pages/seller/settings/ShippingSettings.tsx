import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSellerProfile } from '@hooks/seller/use-seller-profile';
import { FiArrowLeft, FiAlertTriangle, FiTruck, FiCheck } from 'react-icons/fi';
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

export const ShippingSettings: React.FC = () => {
  const navigate = useNavigate();
  const { sellerProfile, isLoading, updateSellerProfileAsync, isUpdating } = useSellerProfile();
  const [blocked, setBlocked] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    console.log('🔧 [ShippingSettings] sellerProfile?.blocked_carriers:', sellerProfile?.blocked_carriers);
    console.log('🔧 [ShippingSettings] typeof:', typeof sellerProfile?.blocked_carriers, 'isArray:', Array.isArray(sellerProfile?.blocked_carriers));
    if (sellerProfile?.blocked_carriers) {
      console.log('🔧 [ShippingSettings] Setting blocked to:', sellerProfile.blocked_carriers);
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
    </div>
  );
};
