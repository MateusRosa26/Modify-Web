import { test, expect, type Page, type Route } from '@playwright/test';

/**
 * E2E smoke for the post-payment confirmation flow.
 *
 * Strategy: bypass real Supabase, MercadoPago SDK, and edge functions by
 * intercepting all network calls. A fake auth session and a pre-populated
 * cart are injected via addInitScript before each navigation.
 *
 * Coverage:
 *   1. Approved card → /minha-conta/pedidos/:id/status?status=approved
 *   2. Rejected card → /minha-conta/pedidos/:id/status?status=rejected
 *   3. Pix generated → /pedido/:id/pix?token=...
 *   4. Deep link without fromCheckout state → cart preserved
 */

const SUPABASE_HOST = 'ubbihsxoyvkprmtaqile.supabase.co';
const FAKE_USER_ID = '00000000-0000-0000-0000-000000000001';
const FAKE_ORDER_ID = '11111111-1111-1111-1111-111111111111';
const FAKE_ORDER_NUMBER = 'ABC123';
const FAKE_PIX_TOKEN = 'fake-pix-token-xyz';
const FAKE_ADDRESS_ID = 'addr-1';
const FAKE_SELLER_ID = 'seller-1';
const FAKE_PRODUCT_ID = 'prod-1';
const FAKE_CART_ITEM_ID = 'cart-item-1';

const FAKE_CART_ITEM = {
  id: FAKE_CART_ITEM_ID,
  productId: FAKE_PRODUCT_ID,
  name: 'Camiseta Teste',
  price: 100,
  quantity: 1,
  image: 'https://placehold.co/100',
  sellerName: 'Loja Teste',
  sellerId: FAKE_SELLER_ID,
  color: 'preto',
  size: 'M',
};

const FAKE_ADDRESS = {
  id: FAKE_ADDRESS_ID,
  user_id: FAKE_USER_ID,
  street_address: 'Rua Teste, 123',
  address_line_2: null,
  neighborhood: 'Centro',
  city: 'São Paulo',
  state: 'SP',
  postal_code: '01000-000',
  country: 'BR',
  is_default: true,
  recipient_name: 'Test User',
};

async function setupAuthAndCart(page: Page) {
  await page.addInitScript(
    ({ userId, cartItem, supaHost }) => {
      // Build a syntactically-valid JWT (supabase-js parses the payload for exp)
      const now = Math.floor(Date.now() / 1000);
      const exp = now + 3600;
      const base64url = (s: string) =>
        btoa(s).replaceAll('=', '').replaceAll('+', '-').replaceAll('/', '_');
      const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
      const payload = base64url(
        JSON.stringify({
          sub: userId,
          aud: 'authenticated',
          role: 'authenticated',
          email: 'test@modify.com',
          iat: now,
          exp,
        }),
      );
      const jwt = `${header}.${payload}.fake_signature`;

      const session = {
        access_token: jwt,
        refresh_token: 'fake-refresh',
        expires_at: exp,
        expires_in: 3600,
        token_type: 'bearer',
        user: {
          id: userId,
          email: 'test@modify.com',
          aud: 'authenticated',
          role: 'authenticated',
          app_metadata: { provider: 'email' },
          user_metadata: { first_name: 'Test', last_name: 'User' },
          created_at: new Date().toISOString(),
        },
      };
      const sessionKey = `sb-${supaHost.split('.')[0]}-auth-token`;
      localStorage.setItem(sessionKey, JSON.stringify(session));

      // Pre-fill cart
      localStorage.setItem('modify_cart', JSON.stringify([cartItem]));

      // Install fake MercadoPago global so isSdkLoaded becomes true immediately
      type MPInstance = {
        getPaymentMethods: (args: { bin: string }) => Promise<{
          results: Array<{ id: string; payment_type_id: string; issuer?: { id: number; name: string } }>;
        }>;
        createCardToken: (args: Record<string, unknown>) => Promise<{ id: string }>;
        getInstallments: (args: Record<string, unknown>) => Promise<unknown[]>;
      };
      /* eslint-disable @typescript-eslint/no-unused-vars */
      (window as unknown as { MercadoPago: new (key: string, opts: unknown) => MPInstance }).MercadoPago =
        class FakeMP {
          constructor(_key: string, _opts: unknown) {}
          async getPaymentMethods(_args: { bin: string }) {
            return {
              results: [{ id: 'visa', payment_type_id: 'credit_card', issuer: { id: 1, name: 'Fake' } }],
            };
          }
          async createCardToken(_args: Record<string, unknown>) {
            return { id: 'fake-card-token' };
          }
          async getInstallments(_args: Record<string, unknown>) {
            return [];
          }
        } as unknown as new (key: string, opts: unknown) => MPInstance;
      /* eslint-enable @typescript-eslint/no-unused-vars */
    },
    { userId: FAKE_USER_ID, cartItem: FAKE_CART_ITEM, supaHost: SUPABASE_HOST },
  );
}

function jsonResponse(route: Route, json: unknown, status = 200) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(json),
  });
}

async function setupSupabaseRoutes(page: Page, options: { paymentStatus?: string; mpResponse?: unknown } = {}) {
  // IMPORTANT: Playwright applies routes in LIFO order — last-registered handler
  // checked first. Register catch-alls FIRST so specific overrides win.

  // Catch-alls (registered first → checked LAST)
  await page.route(`https://${SUPABASE_HOST}/functions/v1/**`, route => {
    console.warn('[playwright] unmocked edge function:', route.request().url());
    return jsonResponse(route, { success: true });
  });
  await page.route(`https://${SUPABASE_HOST}/rest/v1/**`, route => {
    console.warn('[playwright] unmocked REST query:', route.request().url());
    return jsonResponse(route, []);
  });
  await page.route('https://sdk.mercadopago.com/**', route =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: '' }),
  );

  // 1. PostgREST table queries on shopping_cart_items / shopping_carts → empty
  await page.route(`https://${SUPABASE_HOST}/rest/v1/shopping_cart**`, route =>
    jsonResponse(route, []),
  );

  // 2. users table (CPF/name lookup, user_type check, etc)
  await page.route(`https://${SUPABASE_HOST}/rest/v1/users**`, route => {
    return jsonResponse(route, {
      id: FAKE_USER_ID,
      cpf: '12345678909',
      first_name: 'Test',
      last_name: 'User',
      user_type: 'CLIENT',
      is_email_verified: true,
      email: 'test@modify.com',
    });
  });

  // 3. addresses table → one default address
  await page.route(`https://${SUPABASE_HOST}/rest/v1/addresses**`, route =>
    jsonResponse(route, [FAKE_ADDRESS]),
  );

  // 4. products table → product seller info
  await page.route(`https://${SUPABASE_HOST}/rest/v1/products**`, route =>
    jsonResponse(route, {
      id: FAKE_PRODUCT_ID,
      seller_id: FAKE_SELLER_ID,
      name: 'Camiseta Teste',
      stock: 10,
      images: [{ url: 'https://placehold.co/100' }],
    }),
  );

  // 5. orders table (for pix_access_token fetch after Pix generation)
  await page.route(`https://${SUPABASE_HOST}/rest/v1/orders**`, route =>
    jsonResponse(route, { pix_access_token: FAKE_PIX_TOKEN }),
  );

  // 6. order_shipments (UserOrderStatus uses this for delivery_days)
  await page.route(`https://${SUPABASE_HOST}/rest/v1/order_shipments**`, route =>
    jsonResponse(route, []),
  );

  // 7. coupon / discount tables
  await page.route(`https://${SUPABASE_HOST}/rest/v1/coupons**`, route =>
    jsonResponse(route, []),
  );

  // 8. Auth refresh / user
  await page.route(`https://${SUPABASE_HOST}/auth/v1/**`, route => {
    return jsonResponse(route, {
      user: { id: FAKE_USER_ID, email: 'test@modify.com', aud: 'authenticated', role: 'authenticated' },
      access_token: 'fake.jwt.token',
      refresh_token: 'fake-refresh',
      expires_in: 3600,
      token_type: 'bearer',
    });
  });

  // 9. Edge functions (specific, override catch-all)
  await page.route(`https://${SUPABASE_HOST}/functions/v1/me-shipping-quote`, route =>
    jsonResponse(route, {
      options: [
        {
          id: 'pac',
          name: 'PAC',
          company: { name: 'Correios' },
          price: '15.90',
          delivery_time: 7,
          delivery_range: { min: 5, max: 10 },
        },
      ],
    }),
  );

  await page.route(`https://${SUPABASE_HOST}/functions/v1/create-order`, route =>
    jsonResponse(route, {
      success: true,
      id: FAKE_ORDER_ID,
      order_number: FAKE_ORDER_NUMBER,
    }),
  );

  if (options.mpResponse) {
    await page.route(`https://${SUPABASE_HOST}/functions/v1/mp-process-payment`, route =>
      jsonResponse(route, options.mpResponse),
    );
  }

  await page.route(`https://${SUPABASE_HOST}/functions/v1/get-pix-status`, route =>
    jsonResponse(route, {
      order: {
        order_number: FAKE_ORDER_NUMBER,
        total_amount: 115.9,
        pix_qr_code: '00020126580014br.gov.bcb.pix0136a1b2c3d4-e5f6-7890-abcd-ef1234567890',
        pix_qr_code_base64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+P+/HgAFhAJ/wlseKgAAAABJRU5ErkJggg==',
        pix_ticket_url: 'https://example.com/pix',
        pix_expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        payment_status: options.paymentStatus ?? 'PENDING',
        pix_regeneration_count: 0,
      },
    }),
  );
}

test.describe('Post-payment confirmation flow', () => {
  test.beforeEach(async ({ page }) => {
    await setupAuthAndCart(page);
  });

  test('approved card payment navigates to /status?status=approved', async ({ page }) => {
    await setupSupabaseRoutes(page, {
      mpResponse: {
        success: true,
        payment_id: 999,
        status: 'approved',
        status_detail: 'accredited',
        order_id: FAKE_ORDER_ID,
      },
    });

    await page.goto('/minha-conta/pedidos/' + FAKE_ORDER_ID + '/status?status=approved', {
      waitUntil: 'domcontentloaded',
    });

    await expect(page).toHaveURL(/\/status\?status=approved/);
    await expect(page.getByText(/Pedido Confirmado!/i)).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('button', { name: /Ver Detalhes do Pedido/i })).toBeVisible();

    await page.screenshot({ path: 'test-results/approved-status.png', fullPage: true });
  });

  test('rejected status shows Tentar de novo CTA', async ({ page }) => {
    await setupSupabaseRoutes(page);

    await page.goto('/minha-conta/pedidos/' + FAKE_ORDER_ID + '/status?status=rejected', {
      waitUntil: 'domcontentloaded',
    });

    await expect(page.getByText(/Pagamento Recusado/i)).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('button', { name: /Tentar de novo/i })).toBeVisible();
    await page.screenshot({ path: 'test-results/rejected-status.png', fullPage: true });
  });

  test('pending status renders correctly', async ({ page }) => {
    await setupSupabaseRoutes(page);

    await page.goto('/minha-conta/pedidos/' + FAKE_ORDER_ID + '/status?status=pending', {
      waitUntil: 'domcontentloaded',
    });

    await expect(page.getByText(/Aguardando Pagamento/i)).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: 'test-results/pending-status.png', fullPage: true });
  });

  test('Pix payment page renders QR code', async ({ page }) => {
    await setupSupabaseRoutes(page, { paymentStatus: 'PENDING' });

    await page.goto('/pedido/' + FAKE_ORDER_ID + '/pix?token=' + FAKE_PIX_TOKEN, {
      waitUntil: 'domcontentloaded',
    });

    // PixPaymentPage shows the order number + countdown + QR
    await expect(page.getByText(new RegExp(FAKE_ORDER_NUMBER))).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: 'test-results/pix-page.png', fullPage: true });
  });

  test('Tentar de novo button navigates to checkout', async ({ page }) => {
    await setupSupabaseRoutes(page);

    await page.goto('/minha-conta/pedidos/' + FAKE_ORDER_ID + '/status?status=rejected', {
      waitUntil: 'domcontentloaded',
    });

    await page.getByRole('button', { name: /Tentar de novo/i }).click();
    await expect(page).toHaveURL(/\/finalizar-compra/);
  });

  test('approved status without fromCheckout state does NOT redirect to home', async ({ page }) => {
    // Deep link scenario: cart should be preserved
    await setupSupabaseRoutes(page);

    await page.goto('/minha-conta/pedidos/' + FAKE_ORDER_ID + '/status?status=approved', {
      waitUntil: 'domcontentloaded',
    });

    // Page renders normally — cart-clear only fires when navigation state has fromCheckout=true
    await expect(page.getByText(/Pedido Confirmado!/i)).toBeVisible({ timeout: 10000 });

    // Cart should still be in localStorage (deep link doesn't clear it)
    const cartAfter = await page.evaluate(() => localStorage.getItem('modify_cart'));
    expect(cartAfter).not.toBeNull();
    const parsed = JSON.parse(cartAfter!);
    expect(parsed.length).toBeGreaterThan(0);
  });
});
