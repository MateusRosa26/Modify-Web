import React, { useMemo } from 'react';
import { extractProductHighlights } from '@utils/product-highlights';
import type { ProductBase } from '@hooks/product';
import './DescriptionHighlights.css';

export interface DescriptionHighlightsProps {
  product: ProductBase;
  className?: string;
}

export const DescriptionHighlights: React.FC<DescriptionHighlightsProps> = React.memo(({ 
  product,
  className = ''
}) => {
  const highlights = useMemo(
    () => extractProductHighlights(product),
    [product]
  );

  if (highlights.length === 0) {
    return null;
  }

  return (
    <div className={`description-highlights ${className}`}>
      <ul className="highlights-list">
        {highlights.map((highlight, index) => (
          <li key={index} className="highlight-item">
            <span className="highlight-icon" aria-hidden="true">
              {highlight.icon || '✓'}
            </span>
            <span className="highlight-label">{highlight.label}:</span>
            <span className="highlight-value">{highlight.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
});

DescriptionHighlights.displayName = 'DescriptionHighlights';
