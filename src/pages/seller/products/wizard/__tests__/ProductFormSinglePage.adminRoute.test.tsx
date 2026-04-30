import { describe, it, expect } from 'vitest';
import { getEditRouteContext } from '@pages/seller/products/wizard/edit-route-context';

describe('getEditRouteContext', () => {
  it('detecta rota admin /admin/produtos/editar/:id', () => {
    const ctx = getEditRouteContext('/admin/produtos/editar/p1', undefined);
    expect(ctx.isAdminEditRoute).toBe(true);
    expect(ctx.isSellerEditRoute).toBe(false);
    expect(ctx.isEditRoute).toBe(true);
    expect(ctx.productIdFromUrl).toBe('p1');
  });

  it('detecta rota seller /vendedor/produtos/editar/:id', () => {
    const ctx = getEditRouteContext('/vendedor/produtos/editar/p1', undefined);
    expect(ctx.isAdminEditRoute).toBe(false);
    expect(ctx.isSellerEditRoute).toBe(true);
    expect(ctx.isEditRoute).toBe(true);
    expect(ctx.productIdFromUrl).toBe('p1');
  });

  it('rota de criação não é edit route', () => {
    const ctx = getEditRouteContext('/vendedor/produtos/novo', undefined);
    expect(ctx.isAdminEditRoute).toBe(false);
    expect(ctx.isSellerEditRoute).toBe(false);
    expect(ctx.isEditRoute).toBe(false);
    expect(ctx.productIdFromUrl).toBe(null);
  });

  it('productIdFromParams tem prioridade sobre URL parsing', () => {
    const ctx = getEditRouteContext('/vendedor/produtos/editar/from-url', 'from-params');
    expect(ctx.productIdFromUrl).toBe('from-params');
  });

  it('extrai id mesmo com query string ou trailing slash', () => {
    expect(getEditRouteContext('/admin/produtos/editar/abc-123/', undefined).productIdFromUrl).toBe('abc-123');
    expect(getEditRouteContext('/admin/produtos/editar/abc-123', undefined).productIdFromUrl).toBe('abc-123');
  });
});
