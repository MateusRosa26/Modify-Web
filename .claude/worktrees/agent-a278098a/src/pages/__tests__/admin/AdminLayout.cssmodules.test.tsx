import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

vi.mock('@lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      signOut: vi.fn().mockResolvedValue({}),
    },
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({ data: [], error: null }),
      single: vi.fn().mockResolvedValue({ data: null }),
    })),
  },
}));

vi.mock('@constants/routes', () => ({
  ROUTES: {
    HOME: '/',
    ADMIN_DASHBOARD: '/admin',
    ADMIN_PRODUCTS: '/admin/products',
    ADMIN_SALES: '/admin/sales',
    ADMIN_SELLERS: '/admin/sellers',
    ADMIN_USERS: '/admin/users',
    ADMIN_COUPONS: '/admin/coupons',
  },
}));

vi.mock('react-helmet-async', () => ({
  Helmet: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@components/common/AlertModal', () => ({
  AlertModal: () => null,
}));

vi.mock('react-icons/fi', () => ({
  FiHome: () => <span data-testid="icon-home" />,
  FiShoppingBag: () => <span data-testid="icon-shopping" />,
  FiLogOut: () => <span data-testid="icon-logout" />,
  FiPackage: () => <span data-testid="icon-package" />,
  FiUsers: () => <span data-testid="icon-users" />,
  FiUser: () => <span data-testid="icon-user" />,
  FiTag: () => <span data-testid="icon-tag" />,
}));

// ---------------------------------------------------------------------------
// Import (after mocks)
// ---------------------------------------------------------------------------

import { AdminLayout } from '@components/layout/AdminLayout/AdminLayout';

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('AdminLayout — CSS Modules sidebar links', () => {
  const SIDEBAR_LABELS = ['Dashboard', 'Produtos', 'Vendas', 'Vendedores', 'Usuários', 'Cupons'];

  it('all sidebar NavLinks use hashed CSS Module classNames (no bare strings)', () => {
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AdminLayout>
          <div>content</div>
        </AdminLayout>
      </MemoryRouter>,
    );

    const links = screen.getAllByRole('link');
    const sidebarLinks = links.filter((link) =>
      SIDEBAR_LABELS.some((label) => link.textContent?.includes(label)),
    );

    expect(sidebarLinks.length).toBe(6);

    sidebarLinks.forEach((link) => {
      const className = link.getAttribute('class') ?? '';
      // CSS Modules hashes classes — bare "admin-sidebar-link" should NOT appear
      // A hashed class looks like "_admin-sidebar-link_1a2b3" or similar
      expect(className).not.toBe('admin-sidebar-link');
      expect(className).not.toBe('admin-sidebar-link active');
      expect(className).not.toMatch(/^admin-sidebar-link(\s+active)?$/);
      // Positive check: the className should contain something (not empty)
      expect(className.length).toBeGreaterThan(0);
    });
  });
});
