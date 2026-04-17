import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

// ---------------------------------------------------------------------------
// Global mocks
// ---------------------------------------------------------------------------

vi.mock('@lib/supabase', () => ({
  supabase: {
    auth: { getSession: vi.fn().mockResolvedValue({ data: { session: null } }) },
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
  FiPlus: () => <span data-testid="icon-plus" />,
  FiEdit2: () => <span data-testid="icon-edit" />,
  FiTrash2: () => <span data-testid="icon-trash" />,
  FiTag: () => <span data-testid="icon-tag" />,
  FiX: () => <span data-testid="icon-x" />,
}));

// ---------------------------------------------------------------------------
// Mock data
// ---------------------------------------------------------------------------

const mockProducts = [
  {
    id: '1',
    name: 'Camiseta Teste',
    slug: 'camiseta-teste',
    price: 99.9,
    sale_price: null,
    status: 'ACTIVE',
    created_at: '2026-03-01T00:00:00Z',
    seller_id: 's1',
    seller_store: { brand_name: 'Loja Teste' },
  },
  {
    id: '2',
    name: 'Calça Jeans',
    slug: 'calca-jeans',
    price: 199.9,
    sale_price: 149.9,
    status: 'DRAFT',
    created_at: '2026-03-02T00:00:00Z',
    seller_id: 's2',
    seller_store: { brand_name: 'Outra Loja' },
  },
];

const mockOrders = [
  {
    id: 'o1',
    order_number: '1001',
    user_id: 'u1',
    seller_id: 's1',
    status: 'PAYMENT_CONFIRMED',
    order_type: null,
    subtotal: 99.9,
    shipping_cost: 15,
    tax_amount: null,
    discount_amount: null,
    total_amount: 114.9,
    payment_method: 'credit_card',
    payment_status: 'PAID',
    order_date: null,
    created_at: '2026-03-20T10:00:00Z',
    updated_at: '2026-03-20T10:00:00Z',
    mp_payment_id: null,
    items: [],
    buyer: { id: 'u1', first_name: 'João', last_name: 'Silva', email: 'joao@test.com' },
    seller_store: { brand_name: 'Loja Teste' },
  },
];

const mockSellers = [
  {
    id: 's1',
    user_id: 'u1',
    brand_name: 'Loja Teste',
    bio: 'Bio',
    profile_image: null,
    average_rating: 4.5,
    total_reviews: 10,
    total_orders: 20,
    completed_orders: 18,
    is_verified: true,
    is_active: true,
    is_accepting_orders: true,
    created_at: '2026-01-01T00:00:00Z',
    active_products_count: 5,
    platform_fee_percent: 15,
  },
];

const mockUsers = [
  {
    id: 'u1',
    first_name: 'João',
    last_name: 'Silva',
    email: 'joao@test.com',
    user_type: 'BUYER',
    created_at: '2026-01-15T00:00:00Z',
    order_count: 3,
    total_spent: 450.5,
  },
];

const mockCoupons = [
  {
    id: 'c1',
    code: 'MODIFY1234',
    discount_type: 'percentage' as const,
    discount_value: 10,
    max_discount_amount: null,
    min_purchase_amount: 50,
    max_uses: 100,
    max_uses_per_user: 1,
    current_uses: 5,
    valid_from: null,
    valid_until: '2026-12-31',
    applicable_product_ids: null,
    applicable_seller_ids: null,
    is_public: false,
    is_active: true,
    seller_id: null,
    subsidy_type: 'platform',
    created_at: '2026-03-01T00:00:00Z',
  },
];

// ---------------------------------------------------------------------------
// Hook mocks
// ---------------------------------------------------------------------------

const mockUpdateStatus = vi.fn();
const mockRefetchProducts = vi.fn();

vi.mock('@hooks/admin/use-admin-all-products', () => ({
  useAdminAllProducts: () => ({
    products: mockProducts,
    totalCount: 2,
    totalPages: 1,
    isLoading: false,
    error: null,
    refetch: mockRefetchProducts,
    updateStatus: mockUpdateStatus,
    isUpdatingStatus: false,
    sellers: [],
  }),
}));

const mockUpdateOrderStatus = vi.fn();
const mockRefetchSales = vi.fn();

vi.mock('@hooks/admin/use-admin-all-sales', () => ({
  useAdminAllSales: () => ({
    orders: mockOrders,
    totalCount: 1,
    totalPages: 1,
    isLoading: false,
    error: null,
    refetch: mockRefetchSales,
    sellers: [{ id: 's1', brand_name: 'Loja Teste' }],
    updateOrderStatus: mockUpdateOrderStatus,
    isUpdatingStatus: false,
  }),
}));

const mockToggleActiveSeller = vi.fn();
const mockRefetchSellers = vi.fn();

vi.mock('@hooks/admin/use-admin-sellers', () => ({
  useAdminSellers: () => ({
    sellers: mockSellers,
    totalCount: 1,
    totalPages: 1,
    isLoading: false,
    error: null,
    refetch: mockRefetchSellers,
    toggleActive: mockToggleActiveSeller,
    isTogglingActive: false,
    updateFee: vi.fn(),
    isUpdatingFee: false,
  }),
}));

const mockRefetchUsers = vi.fn();

vi.mock('@hooks/admin/use-admin-users', () => ({
  useAdminUsers: () => ({
    users: mockUsers,
    totalCount: 1,
    totalPages: 1,
    isLoading: false,
    error: null,
    refetch: mockRefetchUsers,
  }),
}));

vi.mock('@hooks/admin/use-admin-coupons', () => ({
  useAdminCoupons: () => ({
    coupons: mockCoupons,
    isLoading: false,
    sellers: [{ id: 's1', brand_name: 'Loja Teste' }],
    createCoupon: { mutateAsync: vi.fn() },
    updateCoupon: { mutateAsync: vi.fn() },
    deleteCoupon: { mutateAsync: vi.fn() },
    toggleActive: vi.fn(),
    generateCode: vi.fn().mockResolvedValue('MODIFY5678'),
  }),
}));

// ---------------------------------------------------------------------------
// Imports (after mocks)
// ---------------------------------------------------------------------------

import { AdminProductsPage } from '@pages/admin/AdminProductsPage';
import { AdminSalesPage } from '@pages/admin/AdminSalesPage';
import { AdminSellersPage } from '@pages/admin/AdminSellersPage';
import { AdminUsersPage } from '@pages/admin/AdminUsersPage';
import { AdminCouponsPage } from '@pages/admin/AdminCouponsPage';

// ---------------------------------------------------------------------------
// 1. AdminProductsPage
// ---------------------------------------------------------------------------

describe('AdminProductsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders page title "Gestão de produtos"', () => {
    render(
      <MemoryRouter>
        <AdminProductsPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: /gestão de produtos/i })).toBeInTheDocument();
  });

  it('renders products table with correct columns', () => {
    render(
      <MemoryRouter>
        <AdminProductsPage />
      </MemoryRouter>,
    );
    const headers = ['Nome', 'Preço', 'Loja', 'Status', 'Criado em', 'Ações'];
    headers.forEach((header) => {
      expect(screen.getByRole('columnheader', { name: header })).toBeInTheDocument();
    });
  });

  it('renders pagination controls (Anterior, Próxima, page size selector)', () => {
    render(
      <MemoryRouter>
        <AdminProductsPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('button', { name: /anterior/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /próxima/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/por página/i)).toBeInTheDocument();
  });

  it('renders status filter dropdown with all options', () => {
    render(
      <MemoryRouter>
        <AdminProductsPage />
      </MemoryRouter>,
    );
    const statusSelect = screen.getByLabelText('Status');
    expect(statusSelect).toBeInTheDocument();
    const options = statusSelect.querySelectorAll('option');
    const optionTexts = Array.from(options).map((o) => o.textContent);
    expect(optionTexts).toEqual(['Todos', 'Ativo', 'Rascunho', 'Descontinuado', 'Arquivado', 'Esgotado']);
  });

  it('search input exists with "Buscar" button', () => {
    render(
      <MemoryRouter>
        <AdminProductsPage />
      </MemoryRouter>,
    );
    expect(screen.getByPlaceholderText('Nome do produto')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Buscar' })).toBeInTheDocument();
  });

  it('shows "Nenhum produto encontrado" when products array is empty', async () => {
    const mod = await import('@hooks/admin/use-admin-all-products');
    vi.spyOn(mod, 'useAdminAllProducts').mockReturnValue({
      products: [],
      totalCount: 0,
      totalPages: 0,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
      updateStatus: vi.fn(),
      isUpdatingStatus: false,
      sellers: [],
    } as ReturnType<typeof mod.useAdminAllProducts>);

    render(
      <MemoryRouter>
        <AdminProductsPage />
      </MemoryRouter>,
    );
    expect(screen.getByText(/nenhum produto encontrado/i)).toBeInTheDocument();
  });

  it('page size selector has options 20, 50, 100', () => {
    render(
      <MemoryRouter>
        <AdminProductsPage />
      </MemoryRouter>,
    );
    const pageSizeSelect = screen.getByLabelText(/por página/i);
    const options = pageSizeSelect.querySelectorAll('option');
    const values = Array.from(options).map((o) => o.getAttribute('value'));
    expect(values).toEqual(['20', '50', '100']);
  });
});

// ---------------------------------------------------------------------------
// 2. AdminSalesPage
// ---------------------------------------------------------------------------

describe('AdminSalesPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders page title "Todas as vendas"', () => {
    render(
      <MemoryRouter>
        <AdminSalesPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: /todas as vendas/i })).toBeInTheDocument();
  });

  it('renders all filter controls (date from, date to, status, payment, seller, client search)', () => {
    render(
      <MemoryRouter>
        <AdminSalesPage />
      </MemoryRouter>,
    );
    expect(screen.getByLabelText('De')).toBeInTheDocument();
    expect(screen.getByLabelText('Até')).toBeInTheDocument();
    expect(screen.getByLabelText('Status')).toBeInTheDocument();
    expect(screen.getByLabelText('Pagamento')).toBeInTheDocument();
    expect(screen.getByLabelText('Vendedor')).toBeInTheDocument();
    expect(screen.getByLabelText('Cliente')).toBeInTheDocument();
  });

  it('renders orders table with correct columns', () => {
    render(
      <MemoryRouter>
        <AdminSalesPage />
      </MemoryRouter>,
    );
    const headers = ['Data', 'Nº Pedido', 'Comprador', 'Loja / Vendedor', 'Total', 'Status', 'Pagamento', 'Ações'];
    headers.forEach((header) => {
      expect(screen.getByRole('columnheader', { name: header })).toBeInTheDocument();
    });
  });

  it('status column renders as a select dropdown (not static text)', () => {
    render(
      <MemoryRouter>
        <AdminSalesPage />
      </MemoryRouter>,
    );
    // CSS Modules hashes class names, so query by attribute selector that contains the class name substring
    const allSelects = document.querySelectorAll('select');
    const statusSelects = Array.from(allSelects).filter(
      (el) => el.className.includes('admin-sales-status-select')
    );
    expect(statusSelects.length).toBeGreaterThan(0);
    expect(statusSelects[0].tagName).toBe('SELECT');
  });

  it('renders pagination controls', () => {
    render(
      <MemoryRouter>
        <AdminSalesPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('button', { name: /anterior/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /próxima/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/por página/i)).toBeInTheDocument();
  });

  it('shows "Nenhuma venda encontrada" when orders empty', async () => {
    const mod = await import('@hooks/admin/use-admin-all-sales');
    vi.spyOn(mod, 'useAdminAllSales').mockReturnValue({
      orders: [],
      totalCount: 0,
      totalPages: 0,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
      sellers: [],
      updateOrderStatus: vi.fn(),
      isUpdatingStatus: false,
    } as ReturnType<typeof mod.useAdminAllSales>);

    render(
      <MemoryRouter>
        <AdminSalesPage />
      </MemoryRouter>,
    );
    expect(screen.getByText(/nenhuma venda encontrada/i)).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// 3. AdminSellersPage
// ---------------------------------------------------------------------------

describe('AdminSellersPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders page title containing "vendedores"', () => {
    render(
      <MemoryRouter>
        <AdminSellersPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: /vendedores/i })).toBeInTheDocument();
  });

  it('renders sellers table', () => {
    render(
      <MemoryRouter>
        <AdminSellersPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByText('Loja Teste')).toBeInTheDocument();
  });

  it('renders status filter (Ativo/Inativo)', () => {
    render(
      <MemoryRouter>
        <AdminSellersPage />
      </MemoryRouter>,
    );
    const statusSelect = screen.getByLabelText('Status');
    expect(statusSelect).toBeInTheDocument();
    const options = statusSelect.querySelectorAll('option');
    const optionTexts = Array.from(options).map((o) => o.textContent);
    expect(optionTexts).toEqual(['Todos', 'Ativo', 'Inativo']);
  });

  it('renders pagination controls', () => {
    render(
      <MemoryRouter>
        <AdminSellersPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('button', { name: /anterior/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /próxima/i })).toBeInTheDocument();
  });

  it('shows empty state when no sellers', async () => {
    const mod = await import('@hooks/admin/use-admin-sellers');
    vi.spyOn(mod, 'useAdminSellers').mockReturnValue({
      sellers: [],
      totalCount: 0,
      totalPages: 0,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
      toggleActive: vi.fn(),
      isTogglingActive: false,
      updateFee: vi.fn(),
      isUpdatingFee: false,
    } as ReturnType<typeof mod.useAdminSellers>);

    render(
      <MemoryRouter>
        <AdminSellersPage />
      </MemoryRouter>,
    );
    expect(screen.getByText(/nenhum vendedor encontrado/i)).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// 4. AdminUsersPage
// ---------------------------------------------------------------------------

describe('AdminUsersPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders page title containing "usuarios"', () => {
    render(
      <MemoryRouter>
        <AdminUsersPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: /usuarios/i })).toBeInTheDocument();
  });

  it('renders users table', () => {
    render(
      <MemoryRouter>
        <AdminUsersPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByText('joao@test.com')).toBeInTheDocument();
  });

  it('renders user type filter (Comprador/Vendedor/Admin)', () => {
    render(
      <MemoryRouter>
        <AdminUsersPage />
      </MemoryRouter>,
    );
    const typeSelect = screen.getByLabelText('Tipo');
    expect(typeSelect).toBeInTheDocument();
    const options = typeSelect.querySelectorAll('option');
    const optionTexts = Array.from(options).map((o) => o.textContent);
    expect(optionTexts).toEqual(['Todos', 'Comprador', 'Vendedor', 'Admin']);
  });

  it('renders pagination controls', () => {
    render(
      <MemoryRouter>
        <AdminUsersPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('button', { name: /anterior/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /proxima/i })).toBeInTheDocument();
  });

  it('shows empty state when no users', async () => {
    const mod = await import('@hooks/admin/use-admin-users');
    vi.spyOn(mod, 'useAdminUsers').mockReturnValue({
      users: [],
      totalCount: 0,
      totalPages: 0,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as ReturnType<typeof mod.useAdminUsers>);

    render(
      <MemoryRouter>
        <AdminUsersPage />
      </MemoryRouter>,
    );
    expect(screen.getByText(/nenhum usuario encontrado/i)).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// 5. AdminCouponsPage
// ---------------------------------------------------------------------------

describe('AdminCouponsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders page title "Cupons da Plataforma"', () => {
    render(
      <MemoryRouter>
        <AdminCouponsPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: /cupons da plataforma/i })).toBeInTheDocument();
  });

  it('renders "Novo Cupom" button', () => {
    render(
      <MemoryRouter>
        <AdminCouponsPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('button', { name: /novo cupom/i })).toBeInTheDocument();
  });

  it('renders filter buttons (Todos, Ativos, Inativos)', () => {
    render(
      <MemoryRouter>
        <AdminCouponsPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('button', { name: 'Todos' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ativos' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Inativos' })).toBeInTheDocument();
  });

  it('shows empty state when no coupons', async () => {
    const mod = await import('@hooks/admin/use-admin-coupons');
    vi.spyOn(mod, 'useAdminCoupons').mockReturnValue({
      coupons: [],
      isLoading: false,
      sellers: [],
      createCoupon: { mutateAsync: vi.fn() },
      updateCoupon: { mutateAsync: vi.fn() },
      deleteCoupon: { mutateAsync: vi.fn() },
      toggleActive: vi.fn(),
      generateCode: vi.fn().mockResolvedValue('MODIFY5678'),
    } as unknown as ReturnType<typeof mod.useAdminCoupons>);

    render(
      <MemoryRouter>
        <AdminCouponsPage />
      </MemoryRouter>,
    );
    expect(screen.getByText(/nenhum cupom encontrado/i)).toBeInTheDocument();
  });

  it('renders coupon cards when coupons exist', async () => {
    // Restore default mock in case a previous test overrode it
    const mod = await import('@hooks/admin/use-admin-coupons');
    vi.spyOn(mod, 'useAdminCoupons').mockReturnValue({
      coupons: mockCoupons,
      isLoading: false,
      sellers: [{ id: 's1', brand_name: 'Loja Teste' }],
      createCoupon: { mutateAsync: vi.fn() },
      updateCoupon: { mutateAsync: vi.fn() },
      deleteCoupon: { mutateAsync: vi.fn() },
      toggleActive: vi.fn(),
      generateCode: vi.fn().mockResolvedValue('MODIFY5678'),
    } as unknown as ReturnType<typeof mod.useAdminCoupons>);

    render(
      <MemoryRouter>
        <AdminCouponsPage />
      </MemoryRouter>,
    );
    expect(screen.getByText('MODIFY1234')).toBeInTheDocument();
    expect(screen.getByText(/10% de desconto/i)).toBeInTheDocument();
  });
});
