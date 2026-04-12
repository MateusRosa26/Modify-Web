// src/components/checkout/CheckoutAccordionSection.tsx
import React, { useRef, useEffect } from 'react';
import { FiCheck } from 'react-icons/fi';
import type { SectionState } from '@hooks/checkout/useCheckoutAccordion';
import s from './CheckoutAccordionSection.module.css';

interface CheckoutAccordionSectionProps {
  number: number;
  title: string;
  state: SectionState;
  summary?: string | null;
  onReopen: () => void;
  children: React.ReactNode;
}

export const CheckoutAccordionSection: React.FC<CheckoutAccordionSectionProps> = ({
  number, title, state, summary, onReopen, children,
}) => {
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state === 'active' && contentRef.current) {
      const el = contentRef.current.querySelector<HTMLElement>('input, select, button[type="button"], textarea');
      if (el) setTimeout(() => el.focus(), 350);
    }
  }, [state]);

  return (
    <div className={`${s.section} ${s[`section--${state}`]}`} role="region" aria-labelledby={`accordion-header-${number}`}>
      <button
        id={`accordion-header-${number}`}
        className={s.header}
        onClick={() => { if (state === 'complete') onReopen(); }}
        disabled={state === 'pending'}
        aria-expanded={state === 'active'}
        type="button"
      >
        <span className={`${s.badge} ${s[`badge--${state}`]}`}>
          {state === 'complete' ? <FiCheck size={16} /> : number}
        </span>
        <div className={s.titleWrap}>
          <span className={s.title}>{title}</span>
          {state === 'complete' && summary && <p className={s.summary}>{summary}</p>}
        </div>
        {state === 'complete' && <span className={s.alterarLink}>Alterar</span>}
      </button>
      {state === 'active' && (
        <div className={s.content} ref={contentRef}>{children}</div>
      )}
    </div>
  );
};
