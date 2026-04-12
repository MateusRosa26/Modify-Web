// src/components/checkout/CardBrandIcon.tsx
import React from 'react';

export type CardBrand = 'visa' | 'master' | 'elo' | 'amex' | 'hipercard' | 'unknown';

const BRAND_META: Record<Exclude<CardBrand, 'unknown'>, { label: string; color: string }> = {
  visa:      { label: 'Visa',       color: '#1A1F71' },
  master:    { label: 'Mastercard', color: '#EB001B' },
  elo:       { label: 'Elo',        color: '#00A4E0' },
  amex:      { label: 'Amex',       color: '#006FCF' },
  hipercard: { label: 'Hipercard',  color: '#822124' },
};

const BRANDS = Object.keys(BRAND_META) as Exclude<CardBrand, 'unknown'>[];

export function detectBrandFromBin(bin: string): CardBrand {
  if (!bin) return 'unknown';

  const d = bin.replace(/\D/g, '');
  if (!d) return 'unknown';

  // Elo — check before Visa/Master to avoid false positives
  if (
    d.startsWith('636368') ||
    d.startsWith('438935') ||
    d.startsWith('504175') ||
    d.startsWith('451416') ||
    d.startsWith('636297') ||
    d.startsWith('5066') ||
    d.startsWith('5067')
  ) return 'elo';

  // Hipercard
  if (d.startsWith('606282') || d.startsWith('3841')) return 'hipercard';

  // Amex
  if (d.startsWith('34') || d.startsWith('37')) return 'amex';

  // Mastercard — classic 51-55 and 2221-2720 range
  if (d.length >= 2) {
    const twoDigit = parseInt(d.slice(0, 2), 10);
    if (twoDigit >= 51 && twoDigit <= 55) return 'master';
  }
  if (d.length >= 4) {
    const fourDigit = parseInt(d.slice(0, 4), 10);
    if (fourDigit >= 2221 && fourDigit <= 2720) return 'master';
  }

  // Visa
  if (d.startsWith('4')) return 'visa';

  return 'unknown';
}

interface CardBrandDisplayProps {
  detectedBrand: CardBrand;
}

export const CardBrandDisplay: React.FC<CardBrandDisplayProps> = ({ detectedBrand }) => {
  const noneDetected = detectedBrand === 'unknown';
  const detected = !noneDetected;

  return (
    <div className="ct-brand-display">
      {BRANDS.map(brand => {
        const { label, color } = BRAND_META[brand];
        const isMatch = detected && detectedBrand === brand;

        return (
          <span
            key={brand}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 48,
              height: 24,
              borderRadius: 4,
              border: `1.5px solid ${isMatch ? color : '#e2e8f0'}`,
              color: isMatch ? color : '#a0aec0',
              background: isMatch ? `${color}08` : 'transparent',
              fontSize: 8,
              fontWeight: 700,
              letterSpacing: '0.02em',
              opacity: detected && !isMatch ? 0.35 : 0.7,
              transition: 'opacity 0.2s, border-color 0.2s, color 0.2s',
              userSelect: 'none',
            }}
          >
            {label}
          </span>
        );
      })}
    </div>
  );
};
