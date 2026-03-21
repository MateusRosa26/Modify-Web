import React, { useState, useCallback } from 'react';
import { calculateFitRecommendation } from '@hooks/fitting/useVirtualFitting';
import type { FitPreference, UserMeasurements, FitResult } from '@hooks/fitting/useVirtualFitting';
import type { SizeData } from '@lib/size-tables';
import { useUserPersonalData } from '@hooks/user/use-user-personal-data';
import { useAuth } from '@contexts/AuthContext';
import './VirtualFittingModal.css';

interface VirtualFittingModalProps {
  isOpen: boolean;
  onClose: () => void;
  sizeTable: SizeData[];
  onRecommendation?: (result: FitResult) => void;
}

const MEASUREMENT_HELP: Record<string, string> = {
  busto_cm: 'Meça ao redor do peito, na parte mais larga, com a fita reta nas costas.',
  cintura_cm: 'Meça ao redor da cintura, na parte mais fina, geralmente acima do umbigo.',
  quadril_cm: 'Meça ao redor do quadril, na parte mais larga, incluindo os glúteos.',
};

const PREFERENCE_LABELS: Record<FitPreference, string> = {
  justo: 'Justo',
  regular: 'Regular',
  folgado: 'Folgado',
};

const FIT_STATUS_LABELS: Record<string, string> = {
  ok: 'OK',
  tight: 'Apertado',
  loose: 'Folgado',
  'no-data': '—',
};

export function VirtualFittingModal({ isOpen, onClose, sizeTable, onRecommendation }: VirtualFittingModalProps) {
  const { user } = useAuth();
  const { personalData, updatePersonalData } = useUserPersonalData();

  const [preference, setPreference] = useState<FitPreference>(
    (personalData?.fit_preference as FitPreference) || 'regular'
  );
  const [busto, setBusto] = useState<string>(personalData?.busto_cm?.toString() || '');
  const [cintura, setCintura] = useState<string>(personalData?.cintura_cm?.toString() || '');
  const [quadril, setQuadril] = useState<string>(personalData?.quadril_cm?.toString() || '');
  const [saveToProfile, setSaveToProfile] = useState(true);
  const [showHelp, setShowHelp] = useState<string | null>(null);
  const [result, setResult] = useState<FitResult | null>(null);

  const handleCalculate = useCallback(() => {
    const measurements: UserMeasurements = {
      busto_cm: busto ? Number(busto) : null,
      cintura_cm: cintura ? Number(cintura) : null,
      quadril_cm: quadril ? Number(quadril) : null,
    };

    const fitResult = calculateFitRecommendation(measurements, sizeTable, preference);
    setResult(fitResult);
    onRecommendation?.(fitResult);

    if (saveToProfile && user) {
      updatePersonalData.mutate({
        busto_cm: measurements.busto_cm,
        cintura_cm: measurements.cintura_cm,
        quadril_cm: measurements.quadril_cm,
        fit_preference: preference,
      });
    }
  }, [busto, cintura, quadril, preference, sizeTable, saveToProfile, user, onRecommendation, updatePersonalData]);

  const handleEdit = useCallback(() => {
    setResult(null);
  }, []);

  const hasAtLeastOneMeasurement = !!(busto || cintura || quadril);

  if (!isOpen) return null;

  const recommendedDetail = result?.fitDetails.find(d => d.size === result.recommendedSize);
  const maxPossibleScore = [busto, cintura, quadril].filter(Boolean).length;
  const recommendedSizeData = result?.recommendedSize
    ? sizeTable.find(s => s.size === result.recommendedSize)
    : null;

  return (
    <div className="fitting-modal-overlay" onClick={onClose}>
      <div className="fitting-modal" onClick={(e) => e.stopPropagation()}>
        <div className="fitting-modal-header">
          <h3>{result ? 'Seu tamanho ideal' : 'Descubra seu tamanho ideal'}</h3>
          <button className="fitting-modal-close" onClick={onClose} aria-label="Fechar">✕</button>
        </div>

        {!result ? (
          <>
            <div className="fitting-preference-group">
              <label>Como você prefere o caimento?</label>
              <div className="fitting-preference-buttons">
                {(['justo', 'regular', 'folgado'] as FitPreference[]).map((pref) => (
                  <button
                    key={pref}
                    className={`fitting-preference-btn ${preference === pref ? 'active' : ''}`}
                    onClick={() => setPreference(pref)}
                    type="button"
                  >
                    {PREFERENCE_LABELS[pref]}
                  </button>
                ))}
              </div>
            </div>

            <div className="fitting-measurements">
              {[
                { key: 'busto_cm', label: 'Busto', value: busto, setter: setBusto },
                { key: 'cintura_cm', label: 'Cintura', value: cintura, setter: setCintura },
                { key: 'quadril_cm', label: 'Quadril', value: quadril, setter: setQuadril },
              ].map(({ key, label, value, setter }) => (
                <React.Fragment key={key}>
                  <div className="fitting-field">
                    <label>{label}</label>
                    <input
                      type="number"
                      min="30"
                      max="250"
                      value={value}
                      onChange={(e) => setter(e.target.value)}
                      placeholder="—"
                      aria-label={`${label} em centímetros`}
                    />
                    <span className="fitting-unit">cm</span>
                    <button
                      className="fitting-help-btn"
                      onClick={() => setShowHelp(showHelp === key ? null : key)}
                      type="button"
                      aria-label={`Como medir ${label.toLowerCase()}`}
                    >
                      ⓘ
                    </button>
                  </div>
                  {showHelp === key && (
                    <div className="fitting-help-tooltip">{MEASUREMENT_HELP[key]}</div>
                  )}
                </React.Fragment>
              ))}
            </div>

            {user && (
              <label className="fitting-save-check">
                <input
                  type="checkbox"
                  checked={saveToProfile}
                  onChange={(e) => setSaveToProfile(e.target.checked)}
                />
                Salvar no meu perfil
              </label>
            )}

            <button
              className="fitting-submit-btn"
              onClick={handleCalculate}
              disabled={!hasAtLeastOneMeasurement}
              type="button"
            >
              Ver meu tamanho ideal
            </button>
          </>
        ) : (
          <div className="fitting-result">
            {result.recommendedSize ? (
              <>
                <div className="fitting-result-size">{result.recommendedSize}</div>
                <div className="fitting-result-score">
                  Compatibilidade: {maxPossibleScore > 0 ? Math.round(((recommendedDetail?.score || 0) / maxPossibleScore) * 100) : 0}%
                </div>
                <div className="fitting-result-preference">
                  Caimento: {PREFERENCE_LABELS[preference]}
                </div>

                <div className="fitting-result-details">
                  {busto && recommendedSizeData && (
                    <div className="fitting-detail-row">
                      <span className="fitting-detail-label">Busto {busto}cm</span>
                      <span className="fitting-detail-value">
                        {recommendedSizeData.bust_min}–{recommendedSizeData.bust_max}cm
                      </span>
                      <span className={`fitting-detail-status ${recommendedDetail?.bustFit}`}>
                        {FIT_STATUS_LABELS[recommendedDetail?.bustFit || 'no-data']}
                      </span>
                    </div>
                  )}
                  {cintura && recommendedSizeData && (
                    <div className="fitting-detail-row">
                      <span className="fitting-detail-label">Cintura {cintura}cm</span>
                      <span className="fitting-detail-value">
                        {recommendedSizeData.waist_min}–{recommendedSizeData.waist_max}cm
                      </span>
                      <span className={`fitting-detail-status ${recommendedDetail?.waistFit}`}>
                        {FIT_STATUS_LABELS[recommendedDetail?.waistFit || 'no-data']}
                      </span>
                    </div>
                  )}
                  {quadril && recommendedSizeData && (
                    <div className="fitting-detail-row">
                      <span className="fitting-detail-label">Quadril {quadril}cm</span>
                      <span className="fitting-detail-value">
                        {recommendedSizeData.hips_min}–{recommendedSizeData.hips_max}cm
                      </span>
                      <span className={`fitting-detail-status ${recommendedDetail?.hipsFit}`}>
                        {FIT_STATUS_LABELS[recommendedDetail?.hipsFit || 'no-data']}
                      </span>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="fitting-no-match">
                {!result.hasUserMeasurements
                  ? 'Informe suas medidas para receber uma recomendação.'
                  : 'Nenhum tamanho corresponde às suas medidas. Consulte a tabela de tamanhos completa.'}
              </div>
            )}

            <div className="fitting-result-actions">
              <button className="fitting-btn-edit" onClick={handleEdit} type="button">
                Alterar medidas
              </button>
              <button className="fitting-btn-close" onClick={onClose} type="button">
                Fechar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
