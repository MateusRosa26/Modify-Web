// src/pages/__tests__/StoreSectionChips.test.tsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { StoreSectionChips } from '../store/StoreSectionChips';

// IntersectionObserver não existe em jsdom — mock obrigatório
const mockObserve = vi.fn();
const mockDisconnect = vi.fn();
const mockUnobserve = vi.fn();

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', vi.fn(() => ({
    observe: mockObserve,
    disconnect: mockDisconnect,
    unobserve: mockUnobserve,
  })));
  // jsdom não implementa scrollIntoView — mock global necessário
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  mockObserve.mockClear();
  mockDisconnect.mockClear();
});

const sections = [
  { id: 'abc', name: 'Novidades' },
  { id: 'def', name: 'Básicos' },
  { id: 'ghi', name: 'Promoção' },
];

describe('StoreSectionChips', () => {
  it('renderiza um chip para cada seção', () => {
    render(<StoreSectionChips sections={sections} />);
    expect(screen.getByText('Novidades')).toBeInTheDocument();
    expect(screen.getByText('Básicos')).toBeInTheDocument();
    expect(screen.getByText('Promoção')).toBeInTheDocument();
  });

  it('primeiro chip começa ativo', () => {
    render(<StoreSectionChips sections={sections} />);
    const firstChip = screen.getByText('Novidades').closest('button');
    expect(firstChip).toHaveClass('section-chip--active');
  });

  it('clique no chip chama scrollIntoView do elemento alvo', () => {
    const mockScrollIntoView = vi.fn();
    // Simula a seção no DOM
    const sectionEl = document.createElement('div');
    sectionEl.id = 'section-def';
    sectionEl.scrollIntoView = mockScrollIntoView;
    document.body.appendChild(sectionEl);

    render(<StoreSectionChips sections={sections} />);
    fireEvent.click(screen.getByText('Básicos'));

    expect(mockScrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    document.body.removeChild(sectionEl);
  });

  it('não renderiza nada se há apenas 1 seção', () => {
    const { container } = render(<StoreSectionChips sections={[{ id: 'x', name: 'Única' }]} />);
    expect(container.firstChild).toBeNull();
  });

  it('registra observer em cada elemento data-section-id', () => {
    // Cria elementos de seção simulados no DOM
    sections.forEach(s => {
      const el = document.createElement('div');
      el.dataset.sectionId = s.id;
      document.body.appendChild(el);
    });

    render(<StoreSectionChips sections={sections} />);
    expect(mockObserve).toHaveBeenCalledTimes(sections.length);

    // Limpa
    document.querySelectorAll('[data-section-id]').forEach(el => el.remove());
  });
});
