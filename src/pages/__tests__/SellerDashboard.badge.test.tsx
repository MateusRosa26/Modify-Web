import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { SellerDashboard } from '@pages/seller/dashboard/SellerDashboard';

vi.mock('@hooks/seller/use-seller-subscription', () => ({
  useSellerSubscription: () => ({ subscriptionPlan: 'FREE', isLoading: false }),
}));
vi.mock('@hooks/analytics/use-seller-analytics-adapter', () => ({
  useSellerAnalyticsAdapter: () => ({
    stats: null, periodComparison: null, recentOrders: [], top5Products: [], isLoading: false, error: null,
  }),
}));
vi.mock('@components/orders/OrderCard', () => ({
  OrderCard: () => null,
}));

describe('SellerDashboard — badge de plano', () => {
  it('não exibe badge de plano no header', () => {
    render(
      <MemoryRouter>
        <SellerDashboard />
      </MemoryRouter>
    );
    expect(screen.queryByText('Free')).not.toBeInTheDocument();
    expect(screen.queryByText('Plus')).not.toBeInTheDocument();
    expect(screen.queryByText('Pro')).not.toBeInTheDocument();
  });
});
