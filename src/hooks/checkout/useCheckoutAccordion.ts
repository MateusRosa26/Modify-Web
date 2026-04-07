// src/hooks/checkout/useCheckoutAccordion.ts
import { useState, useCallback } from 'react';

export type AccordionSectionId = 'address' | 'shipping' | 'payment';
export type SectionState = 'pending' | 'active' | 'complete';

export interface UseCheckoutAccordionReturn {
  activeSection: AccordionSectionId;
  completedSummaries: Map<AccordionSectionId, string>;
  completeSection: (id: AccordionSectionId, summary: string) => void;
  reopenSection: (id: AccordionSectionId) => void;
  getSectionState: (id: AccordionSectionId) => SectionState;
  getSummary: (id: AccordionSectionId) => string | null;
  allRequiredComplete: boolean;
}

export function useCheckoutAccordion(
  initialSection: AccordionSectionId = 'address',
  initialCompleted?: Map<AccordionSectionId, string>,
): UseCheckoutAccordionReturn {
  const [activeSection, setActiveSection] = useState<AccordionSectionId>(initialSection);
  const [completedSummaries, setCompletedSummaries] = useState<Map<AccordionSectionId, string>>(
    () => initialCompleted ?? new Map(),
  );

  const completeSection = useCallback((id: AccordionSectionId, summary: string) => {
    setCompletedSummaries(prev => {
      const next = new Map(prev);
      next.set(id, summary);
      return next;
    });
    // Auto-advance to next section
    if (id === 'address') setActiveSection('shipping');
    else if (id === 'shipping') setActiveSection('payment');
  }, []);

  const reopenSection = useCallback((id: AccordionSectionId) => {
    setActiveSection(id);
    // Remove completion for this section and all below
    setCompletedSummaries(prev => {
      const next = new Map(prev);
      if (id === 'address') {
        next.delete('address');
        next.delete('shipping');
      } else if (id === 'shipping') {
        next.delete('shipping');
      }
      return next;
    });
  }, []);

  const getSectionState = useCallback((id: AccordionSectionId): SectionState => {
    if (completedSummaries.has(id)) return 'complete';
    if (activeSection === id) return 'active';
    return 'pending';
  }, [completedSummaries, activeSection]);

  const getSummary = useCallback((id: AccordionSectionId): string | null => {
    return completedSummaries.get(id) ?? null;
  }, [completedSummaries]);

  const allRequiredComplete = completedSummaries.has('address') && completedSummaries.has('shipping') && activeSection === 'payment';

  return {
    activeSection,
    completedSummaries,
    completeSection,
    reopenSection,
    getSectionState,
    getSummary,
    allRequiredComplete,
  };
}
