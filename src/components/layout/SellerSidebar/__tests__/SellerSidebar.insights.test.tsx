import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { SellerSidebar } from '../SellerSidebar';

// Simular seller sem acesso PRO — no código atual "Insights" seria ocultado
vi.mock('@hooks/analytics/use-analytics-access', () => ({
  useAnalyticsAccess: () => ({ canAccessAnalyticsPro: false }),
}));
vi.mock('@lib/supabase', () => ({
  supabase: { auth: { getSession: vi.fn(), signOut: vi.fn() } },
}));
// Vite trata assets PNG como strings em vitest (retorna o nome do arquivo).
// O mock abaixo é defensivo para garantir estabilidade caso o env mude.
vi.mock('@assets/Logos/LOGO_MODIFAY_FINAL.png', () => ({ default: 'logo.png' }));

describe('SellerSidebar — item Dashboard', () => {
  it('exibe "Dashboard" mesmo quando canAccessAnalyticsPro é false', () => {
    render(
      <MemoryRouter>
        <SellerSidebar />
      </MemoryRouter>
    );
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
  });
});
