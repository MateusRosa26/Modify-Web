import { useState, useEffect } from 'react';
import { FiX, FiSend, FiCheck, FiLoader } from 'react-icons/fi';
import type { CampaignPreset, PrepareCampaignResult } from '../../types/campaign';
import { useSellerCampaigns } from '@hooks/seller/use-seller-campaigns';
import { SEGMENT_MAP } from '@hooks/dashboard/constants';
import styles from './CampaignModal.module.css';

interface CampaignModalProps {
  open: boolean;
  preset: CampaignPreset | null;
  onClose: () => void;
}

type Step = 'form' | 'prepared' | 'dispatching' | 'done';

// Human-readable label for a segment key like "recent_new", "distant_loyal", etc.
function segmentLabel(key: string): string {
  const parts = key.split('_');
  // Keys are "{recency}_{frequency}" but "very_distant" has 3 parts
  let recency: string;
  let frequency: string;
  if (parts[0] === 'very') {
    recency = 'very_distant';
    frequency = parts[2] ?? '';
  } else {
    recency = parts[0];
    frequency = parts[1] ?? '';
  }
  const segmentInfo =
    SEGMENT_MAP[recency as keyof typeof SEGMENT_MAP]?.[
      frequency as 'new' | 'recurring' | 'loyal'
    ];
  return segmentInfo?.name ?? key;
}

const DISCOUNT_TYPE_LABELS: Record<string, string> = {
  percentage: 'Porcentagem (%)',
  fixed: 'Valor fixo (R$)',
  free_shipping: 'Frete grátis',
};

export function CampaignModal({ open, preset, onClose }: CampaignModalProps) {
  const { createCampaign, isCreating, prepareCampaign, isPreparing, dispatchCampaign, isDispatching } =
    useSellerCampaigns();

  // Form state — populated from preset when it changes
  const [codePrefix, setCodePrefix] = useState('');
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed' | 'free_shipping'>('percentage');
  const [discountValue, setDiscountValue] = useState<string>('');
  const [minPurchase, setMinPurchase] = useState<string>('');
  const [maxDiscount, setMaxDiscount] = useState<string>('');
  const [validityDays, setValidityDays] = useState<string>('30');

  // Workflow state
  const [step, setStep] = useState<Step>('form');
  const [campaignId, setCampaignId] = useState<string | null>(null);
  const [prepareResult, setPrepareResult] = useState<PrepareCampaignResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Populate form when preset changes or modal opens
  useEffect(() => {
    if (open && preset) {
      setCodePrefix(preset.codePrefixSuggestion ?? '');
      setDiscountType(preset.discountType ?? 'percentage');
      setDiscountValue(preset.discountValue > 0 ? String(preset.discountValue) : '');
      setMinPurchase('');
      setMaxDiscount('');
      setValidityDays(String(preset.validityDays ?? 30));
      setStep('form');
      setCampaignId(null);
      setPrepareResult(null);
      setError(null);
    }
  }, [open, preset]);

  if (!open || !preset) return null;

  // ── Handlers ──────────────────────────────────────────────

  async function handleCreateAndPrepare(e: React.FormEvent) {
    e.preventDefault();
    if (!preset) return;
    setError(null);

    if (!codePrefix.trim()) {
      setError('Informe o prefixo do cupom.');
      return;
    }
    if (discountType !== 'free_shipping' && (!discountValue || Number(discountValue) <= 0)) {
      setError('Informe o valor do desconto.');
      return;
    }
    const days = Number(validityDays);
    if (!days || days < 1 || days > 90) {
      setError('Validade deve ser entre 1 e 90 dias.');
      return;
    }

    try {
      const validUntil = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

      const campaign = await createCampaign({
        code_prefix: codePrefix.toUpperCase().replace(/[^A-Z0-9]/g, ''),
        discount_type: discountType,
        discount_value: discountType === 'free_shipping' ? 0 : Number(discountValue),
        min_purchase_amount: minPurchase ? Number(minPurchase) : null,
        max_discount_amount: maxDiscount ? Number(maxDiscount) : null,
        valid_until: validUntil,
        source_type: preset.sourceType,
        source_key: preset.sourceKey,
        target_segment_keys: preset.targetSegmentKeys,
      });

      setCampaignId(campaign.id);

      const result = await prepareCampaign(campaign.id);
      setPrepareResult(result);
      setStep('prepared');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ocorreu um erro. Tente novamente.');
    }
  }

  async function handleDispatch() {
    if (!campaignId) return;
    setError(null);
    setStep('dispatching');

    try {
      await dispatchCampaign(campaignId);
      setStep('done');
    } catch (err) {
      setStep('prepared');
      setError(err instanceof Error ? err.message : 'Erro ao enviar emails. Tente novamente.');
    }
  }

  // ── Render helpers ─────────────────────────────────────────

  const isBusy = isCreating || isPreparing || isDispatching;

  function renderForm() {
    return (
      <form className={styles.form} onSubmit={handleCreateAndPrepare} noValidate>
        {/* Prefixo do código */}
        <div className={styles.fieldGroup}>
          <label className={styles.label} htmlFor="cm-code-prefix">
            Prefixo do cupom
          </label>
          <input
            id="cm-code-prefix"
            className={styles.input}
            type="text"
            value={codePrefix}
            onChange={(e) =>
              setCodePrefix(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
            }
            placeholder="Ex: VIP"
            maxLength={20}
            autoComplete="off"
          />
          <span className={styles.hint}>Apenas letras maiúsculas e números.</span>
        </div>

        {/* Tipo de desconto */}
        <div className={styles.fieldGroup}>
          <label className={styles.label} htmlFor="cm-discount-type">
            Tipo de desconto
          </label>
          <select
            id="cm-discount-type"
            className={styles.select}
            value={discountType}
            onChange={(e) =>
              setDiscountType(e.target.value as 'percentage' | 'fixed' | 'free_shipping')
            }
          >
            {Object.entries(DISCOUNT_TYPE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        {/* Valor do desconto (oculto para frete grátis) */}
        {discountType !== 'free_shipping' && (
          <div className={styles.fieldGroup}>
            <label className={styles.label} htmlFor="cm-discount-value">
              {discountType === 'percentage' ? 'Desconto (%)' : 'Desconto (R$)'}
            </label>
            <input
              id="cm-discount-value"
              className={styles.input}
              type="number"
              min={1}
              max={discountType === 'percentage' ? 100 : undefined}
              step="0.01"
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              placeholder={discountType === 'percentage' ? 'Ex: 15' : 'Ex: 30,00'}
            />
          </div>
        )}

        {/* Compra mínima */}
        <div className={styles.fieldGroup}>
          <label className={styles.label} htmlFor="cm-min-purchase">
            Compra mínima (R$) <span style={{ color: '#a3a3a3', fontWeight: 400 }}>— opcional</span>
          </label>
          <input
            id="cm-min-purchase"
            className={styles.input}
            type="number"
            min={0}
            step="0.01"
            value={minPurchase}
            onChange={(e) => setMinPurchase(e.target.value)}
            placeholder="Ex: 100,00"
          />
        </div>

        {/* Desconto máximo (só para % e frete) */}
        {discountType !== 'fixed' && (
          <div className={styles.fieldGroup}>
            <label className={styles.label} htmlFor="cm-max-discount">
              Desconto máximo (R$) <span style={{ color: '#a3a3a3', fontWeight: 400 }}>— opcional</span>
            </label>
            <input
              id="cm-max-discount"
              className={styles.input}
              type="number"
              min={0}
              step="0.01"
              value={maxDiscount}
              onChange={(e) => setMaxDiscount(e.target.value)}
              placeholder="Ex: 50,00"
            />
          </div>
        )}

        {/* Validade */}
        <div className={styles.fieldGroup}>
          <label className={styles.label} htmlFor="cm-validity">
            Validade (dias)
          </label>
          <input
            id="cm-validity"
            className={styles.input}
            type="number"
            min={1}
            max={90}
            value={validityDays}
            onChange={(e) => setValidityDays(e.target.value)}
            placeholder="Ex: 30"
          />
        </div>

        {/* Segmentos alvo (somente leitura) */}
        {preset && preset.targetSegmentKeys.length > 0 && (
          <div className={styles.fieldGroup}>
            <span className={styles.label}>Segmentos alvo</span>
            <div className={styles.badgesWrapper}>
              {preset.targetSegmentKeys.length === 0 ? (
                <span className={styles.noBadges}>Todos os clientes elegíveis</span>
              ) : (
                preset.targetSegmentKeys.map((key) => (
                  <span key={key} className={styles.badge}>
                    {segmentLabel(key)}
                  </span>
                ))
              )}
            </div>
          </div>
        )}

        {error && <p className={styles.error}>{error}</p>}

        <button
          type="submit"
          className={styles.primaryBtn}
          disabled={isBusy}
        >
          {isBusy ? (
            <>
              <FiLoader className={styles.spin} size={16} />
              {isCreating ? 'Criando campanha...' : 'Preparando...'}
            </>
          ) : (
            <>
              <FiSend size={16} />
              Criar Campanha
            </>
          )}
        </button>
      </form>
    );
  }

  function renderPrepared() {
    if (!prepareResult) return null;
    const { totalSegment, eligible, excluded } = prepareResult;
    const hasEligible = eligible > 0;
    const discountLabel =
      discountType === 'free_shipping'
        ? 'frete grátis'
        : discountType === 'percentage'
        ? `${discountValue}% de desconto`
        : `R$ ${Number(discountValue).toFixed(2).replace('.', ',')} de desconto`;

    return (
      <div className={styles.preparedBody}>
        <div className={styles.summaryCard}>
          <p className={styles.summaryTitle}>
            Campanha{' '}
            <span className={styles.summaryHighlight}>
              {codePrefix}
            </span>{' '}
            criada com{' '}
            <span className={styles.summaryHighlight}>{discountLabel}</span>
          </p>
          <p className={styles.summaryLine}>
            <span className={styles.summaryHighlight}>{totalSegment}</span> clientes no segmento —{' '}
            <span className={styles.summaryHighlight}>{eligible}</span> elegíveis
            {excluded > 0 && (
              <>
                {' '}
                (<span className={styles.summaryHighlight}>{excluded}</span> receberam cupom recentemente)
              </>
            )}
          </p>
        </div>

        {error && <p className={styles.error}>{error}</p>}

        {hasEligible ? (
          <button
            type="button"
            className={styles.primaryBtn}
            onClick={handleDispatch}
            disabled={isBusy}
          >
            <FiSend size={16} />
            Enviar cupom para {eligible} {eligible === 1 ? 'cliente' : 'clientes'}
          </button>
        ) : (
          <p className={styles.emptyEligible}>
            Nenhum cliente elegível para receber o cupom neste momento.
          </p>
        )}

        <button type="button" className={styles.secondaryBtn} onClick={onClose}>
          Cancelar
        </button>
      </div>
    );
  }

  function renderDispatching() {
    return (
      <div className={styles.dispatchingBody}>
        <div className={styles.spinnerWrapper}>
          <FiLoader className={styles.spin} size={40} />
        </div>
        <p className={styles.dispatchingText}>Enviando emails em lotes...</p>
      </div>
    );
  }

  function renderDone() {
    return (
      <div className={styles.doneBody}>
        <FiCheck className={styles.successIcon} size={48} strokeWidth={2.5} />
        <p className={styles.doneTitle}>Emails enviados com sucesso!</p>
        <p className={styles.doneSubtitle}>
          Sua campanha está ativa. Acompanhe o desempenho no painel de cupons.
        </p>
        <button type="button" className={styles.primaryBtn} onClick={onClose}>
          <FiCheck size={16} />
          Fechar
        </button>
      </div>
    );
  }

  const stepTitles: Record<Step, string> = {
    form: 'Nova Campanha',
    prepared: 'Campanha Pronta',
    dispatching: 'Enviando...',
    done: 'Concluído',
  };

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-label={stepTitles[step]}
      onClick={(e) => {
        if (e.target === e.currentTarget && step !== 'dispatching') onClose();
      }}
    >
      <div className={styles.modal}>
        <div className={styles.header}>
          <h2 className={styles.title}>{stepTitles[step]}</h2>
          {step !== 'dispatching' && (
            <button
              type="button"
              className={styles.closeBtn}
              onClick={onClose}
              aria-label="Fechar modal"
            >
              <FiX size={20} />
            </button>
          )}
        </div>

        {step === 'form' && renderForm()}
        {step === 'prepared' && renderPrepared()}
        {step === 'dispatching' && renderDispatching()}
        {step === 'done' && renderDone()}
      </div>
    </div>
  );
}
