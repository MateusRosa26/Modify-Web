import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { Breadcrumb } from '../Breadcrumb';
import type { BreadcrumbItem } from '../Breadcrumb';

function renderWithProviders(items: BreadcrumbItem[], jsonLd = false) {
  return render(
    <HelmetProvider>
      <BrowserRouter>
        <Breadcrumb items={items} jsonLd={jsonLd} />
      </BrowserRouter>
    </HelmetProvider>
  );
}

describe('Breadcrumb', () => {
  it('renders nav with aria-label="Breadcrumb"', () => {
    renderWithProviders([{ label: 'Início', href: '/' }, { label: 'Sobre' }]);
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBeTruthy();
  });

  it('returns null when items is empty', () => {
    const { container } = renderWithProviders([]);
    expect(container.firstChild).toBeNull();
  });

  it('renders items with links except the last', () => {
    renderWithProviders([
      { label: 'Início', href: '/' },
      { label: 'Categoria', href: '/categoria' },
      { label: 'Produto' },
    ]);

    const inicioLink = screen.getByRole('link', { name: 'Início' });
    expect(inicioLink).toBeTruthy();
    expect(inicioLink.getAttribute('href')).toBe('/');

    const categoriaLink = screen.getByRole('link', { name: 'Categoria' });
    expect(categoriaLink).toBeTruthy();
    expect(categoriaLink.getAttribute('href')).toBe('/categoria');

    // Last item should not be a link
    expect(screen.queryByRole('link', { name: 'Produto' })).toBeNull();
    expect(screen.getByText('Produto')).toBeTruthy();
  });

  it('marks last item with aria-current="page"', () => {
    renderWithProviders([{ label: 'Início', href: '/' }, { label: 'Sobre' }]);

    const currentPage = screen.getByText('Sobre');
    expect(currentPage.getAttribute('aria-current')).toBe('page');
  });

  it('does not mark non-last items with aria-current', () => {
    renderWithProviders([
      { label: 'Início', href: '/' },
      { label: 'Categoria', href: '/categoria' },
      { label: 'Produto' },
    ]);

    const inicioLink = screen.getByRole('link', { name: 'Início' });
    expect(inicioLink.getAttribute('aria-current')).toBeNull();
  });

  it('renders separator between items', () => {
    renderWithProviders([{ label: 'Início', href: '/' }, { label: 'Sobre' }]);

    const separators = screen.getAllByText('>');
    expect(separators.length).toBe(1);
  });

  it('renders correct number of separators for multiple items', () => {
    renderWithProviders([
      { label: 'Início', href: '/' },
      { label: 'Categoria', href: '/categoria' },
      { label: 'Produto' },
    ]);

    const separators = screen.getAllByText('>');
    expect(separators.length).toBe(2);
  });

  it('renders single item without separator and with aria-current="page"', () => {
    renderWithProviders([{ label: 'Sobre' }]);

    expect(screen.queryByText('>')).toBeNull();
    const item = screen.getByText('Sobre');
    expect(item.getAttribute('aria-current')).toBe('page');
  });

  it('renders item without href as span even if not last', () => {
    renderWithProviders([
      { label: 'Início' }, // no href, not last
      { label: 'Sobre' },
    ]);

    // Neither should be a link since first has no href
    expect(screen.queryByRole('link', { name: 'Início' })).toBeNull();
    expect(screen.getByText('Início')).toBeTruthy();
  });
});
