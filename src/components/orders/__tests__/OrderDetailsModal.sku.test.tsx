import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

// Mock heavy dependencies that OrderDetailsModal pulls in
vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
}));

vi.mock('@hooks/shipment/use-melhor-envio', () => ({
  default: () => ({
    downloadShippingLabelPDF: vi.fn(),
    getPickupPoints: vi.fn(),
  }),
}));

vi.mock('@utils/formatters', () => ({
  formatCurrency: (v: number) => `R$ ${v}`,
}));

vi.mock('@lib/colors', () => ({
  getColorDisplayName: (c: string) => c,
}));

vi.mock('@utils/validation', () => ({
  formatCPF: (v: string) => v,
}));

vi.mock('@/utils/shipping/download-pdf', () => ({
  forceDownloadPdf: vi.fn(),
}));

vi.mock('@components/common/AlertModal', () => ({
  AlertModal: () => null,
}));

import { OrderDetailsModal } from '../OrderDetailsModal';
import type { SellerOrder } from '@hooks/seller/use-seller-orders';

const STATUS_LABELS: Record<string, string> = {
  PENDING_PAYMENT: 'Aguardando Pagamento',
};

/** Minimal SellerOrder fixture — only the fields the component accesses */
const makeOrder = (skuValue: string | null | undefined): SellerOrder =>
  ({
    id: 'order-1',
    order_number: '00001',
    user_id: 'user-1',
    seller_id: 'seller-1',
    status: 'PENDING_PAYMENT',
    order_type: 'READY_TO_WEAR',
    subtotal: 100,
    shipping_cost: 10,
    tax_amount: 0,
    discount_amount: 0,
    total_amount: 110,
    payment_method: 'PIX',
    payment_status: 'PENDING',
    order_date: '2026-01-01T00:00:00Z',
    customer_notes: null,
    seller_notes: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    billing_address_id: null,
    items: [
      {
        id: 'item-1',
        order_id: 'order-1',
        product_id: 'prod-1',
        quantity: 1,
        unit_price: 100,
        total_price: 100,
        selected_size: 'M',
        selected_color: 'branco',
        selected_material: null,
        sku: skuValue ?? null,
        customization_details: null,
        item_status: 'PENDING',
        customer_notes: null,
        seller_notes: null,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
        product: {
          id: 'prod-1',
          name: 'Camiseta Teste',
          slug: 'camiseta-teste',
          price: 100,
          sale_price: null,
          images: [],
        },
      },
    ],
    customer: null,
    shipping_address: null,
    order_shipments: [],
    has_label_purchased: false,
    has_label_generated: false,
  } as any);

describe('OrderDetailsModal — SKU display', () => {
  it('renders SKU when present', () => {
    render(
      <OrderDetailsModal
        order={makeOrder('CAM-001-M-BRANCO')}
        isOpen={true}
        onClose={vi.fn()}
        statusLabels={STATUS_LABELS}
      />
    );

    expect(screen.getByText(/SKU:\s*CAM-001-M-BRANCO/)).toBeInTheDocument();
  });

  it('does not render SKU when null', () => {
    render(
      <OrderDetailsModal
        order={makeOrder(null)}
        isOpen={true}
        onClose={vi.fn()}
        statusLabels={STATUS_LABELS}
      />
    );

    expect(screen.queryByText(/SKU:/)).not.toBeInTheDocument();
  });
});
