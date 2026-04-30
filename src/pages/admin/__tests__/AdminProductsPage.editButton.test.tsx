import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import React from 'react';

vi.mock('@hooks/admin/use-admin-all-products', () => ({
  useAdminAllProducts: () => ({
    products: [
      {
        id: 'p1',
        name: 'Produto Teste',
        slug: 'produto-teste',
        short_id: 'ABCD1234',
        status: 'ACTIVE',
        seller: { brand_name: 'Loja Teste' },
        seller_id: 'seller-1',
        price: 100,
        sale_price: null,
        gender: 'FEMININO',
        categories: { slug: 'roupas' },
        subcategories: { slug: 'camisetas' },
        created_at: '2026-04-30T00:00:00Z',
        total_stock: 5,
        is_in_stock: true,
      },
    ],
    isLoading: false,
    totalCount: 1,
    totalPages: 1,
    sellers: [],
    error: null,
    refetch: vi.fn(),
    updateStatus: vi.fn(),
    isUpdatingStatus: false,
  }),
}));

import { AdminProductsPage } from '@pages/admin/AdminProductsPage';

describe('AdminProductsPage — botão Editar', () => {
  it('renderiza link "Editar" apontando para /admin/produtos/editar/<id>', () => {
    render(
      <HelmetProvider>
        <MemoryRouter>
          <AdminProductsPage />
        </MemoryRouter>
      </HelmetProvider>,
    );

    const editLink = screen.getByRole('link', { name: /editar/i });
    expect(editLink).toBeInTheDocument();
    expect(editLink).toHaveAttribute('href', '/admin/produtos/editar/p1');
  });
});
