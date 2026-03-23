// src/pages/store/StoreSectionChips.tsx
import React, { useState, useEffect, useRef } from 'react';

interface StoreSectionChipsProps {
  sections: Array<{ id: string; name: string }>;
}

export const StoreSectionChips: React.FC<StoreSectionChipsProps> = ({ sections }) => {
  const [activeId, setActiveId] = useState<string>(sections[0]?.id ?? '');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const elements: Element[] = [];
    const observer = new IntersectionObserver(
      (entries) => {
        // O primeiro entry visível com intersectionRatio ≥ 0.3 vira o ativo
        const visible = entries.find(e => e.isIntersecting);
        if (visible) {
          const id = (visible.target as HTMLElement).dataset.sectionId ?? '';
          if (id) setActiveId(id);
        }
      },
      { threshold: 0.3 }
    );

    sections.forEach(({ id }) => {
      const el = document.querySelector(`[data-section-id="${id}"]`);
      if (el) {
        observer.observe(el);
        elements.push(el);
      }
    });

    return () => observer.disconnect();
  }, [sections]);

  if (sections.length <= 1) return null;

  const handleChipClick = (id: string) => {
    setActiveId(id);
    const el = document.getElementById(`section-${id}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="store-section-chips" ref={scrollRef} role="navigation" aria-label="Seções da loja">
      {sections.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          className={`section-chip ${id === activeId ? 'section-chip--active' : 'section-chip--inactive'}`}
          onClick={() => handleChipClick(id)}
          aria-current={id === activeId ? 'true' : undefined}
        >
          {name}
        </button>
      ))}
    </div>
  );
};
