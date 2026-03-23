// src/pages/store/StoreSectionChips.tsx
import React, { useState, useEffect, useRef } from 'react';

interface StoreSectionChipsProps {
  sections: Array<{ id: string; name: string }>;
}

export const StoreSectionChips: React.FC<StoreSectionChipsProps> = ({ sections }) => {
  const [activeId, setActiveId] = useState<string>(sections[0]?.id ?? '');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (sections.length <= 1) return;
    const observer = new IntersectionObserver(
      (entries) => {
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
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [sections]);

  useEffect(() => {
    if (!containerRef.current || !activeId) return;
    const activeBtn = containerRef.current.querySelector<HTMLElement>(
      `[data-chip-id="${activeId}"]`
    );
    if (activeBtn) {
      activeBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    }
  }, [activeId]);

  if (sections.length <= 1) return null;

  const handleChipClick = (id: string) => {
    setActiveId(id);
    const el = document.getElementById(`section-${id}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="store-section-chips" ref={containerRef} role="navigation" aria-label="Seções da loja">
      {sections.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          data-chip-id={id}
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
