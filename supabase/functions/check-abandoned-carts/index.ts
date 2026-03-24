import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const APP_URL = Deno.env.get('APP_URL') || 'https://www.modifybr.com.br';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// --- Inline email HTML builders ---

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function formatPrice(value: number): string {
  return `R$ ${value.toFixed(2).replace('.', ',')}`;
}

function buildItemsHtml(items: any[]): string {
  return items.map((item: any) => `
    <tr>
      <td style="padding:12px;border-bottom:1px solid #eee;">
        <img src="${esc(item.product_image || '')}" alt="${esc(item.product_name)}" width="120" height="120" style="border-radius:8px;object-fit:cover;" />
      </td>
      <td style="padding:12px;border-bottom:1px solid #eee;vertical-align:top;">
        <strong style="color:#333;">${esc(item.product_name)}</strong><br/>
        <span style="color:#666;font-size:13px;">
          ${item.color_name ? `Cor: ${esc(item.color_name)}` : ''}
          ${item.color_name && item.size ? ' &middot; ' : ''}
          ${item.size ? `Tam: ${esc(item.size)}` : ''}
        </span><br/>
        <span style="color:#666;font-size:13px;">Qtd: ${item.quantity}</span>
      </td>
      <td style="padding:12px;border-bottom:1px solid #eee;vertical-align:top;text-align:right;">
        <strong style="color:#333;">${formatPrice(Number(item.price))}</strong>
      </td>
    </tr>
  `).join('');
}

function buildCouponsHtml(coupons: any[]): string {
  if (coupons.length === 0) return '';
  return coupons.map((c: any) => {
    const discount = c.discount_type === 'percentage'
      ? `${c.discount_value}% de desconto`
      : `${formatPrice(c.discount_value)} de desconto`;
    const rules: string[] = [];
    if (c.valid_until) rules.push(`Válido até ${new Date(c.valid_until).toLocaleDateString('pt-BR')}`);
    if (c.min_purchase_amount) rules.push(`Compra mínima: ${formatPrice(c.min_purchase_amount)}`);
    return `
      <div style="background:#fdf4ee;border:1px solid #e6a57e;border-radius:8px;padding:16px;margin:16px 0;">
        <p style="margin:0 0 8px;color:#333;">
          A loja <strong>${esc(c.seller_name)}</strong> tem um presente pra você!
        </p>
        <p style="margin:0 0 8px;font-size:18px;font-weight:bold;color:#e6a57e;">
          Use o cupom ${esc(c.code)} e ganhe ${discount}!
        </p>
        ${rules.length > 0 ? `<p style="margin:0;color:#888;font-size:12px;">${rules.join(' &middot; ')}</p>` : ''}
      </div>
    `;
  }).join('');
}

function buildEmailHtml(userName: string, items: any[], coupons: any[], recoveryUrl: string): string {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"/></head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:Arial,sans-serif;">
  <div style="max-width:600px;margin:0 auto;background:#fff;">
    <div style="background:#FAFAFA;padding:24px;text-align:center;">
      <h1 style="margin:0;color:#333;font-size:20px;">Modify</h1>
      <p style="margin:4px 0 0;color:#888;font-size:14px;">Seu carrinho está esperando</p>
    </div>
    <div style="border-top:4px solid #e6a57e;padding:24px;">
      <p style="color:#333;font-size:16px;">Oi ${esc(userName)},</p>
      <p style="color:#555;">Notamos que você deixou alguns itens no seu carrinho. Eles ainda estão esperando por você!</p>
      <table width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0;">
        ${buildItemsHtml(items)}
      </table>
      ${buildCouponsHtml(coupons)}
      <div style="text-align:center;margin:24px 0;">
        <a href="${esc(recoveryUrl)}"
           style="display:inline-block;background:#e6a57e;color:#fff;padding:14px 32px;border-radius:8px;text-decoration:none;font-weight:bold;font-size:16px;">
          Voltar ao meu carrinho
        </a>
      </div>
    </div>
    <div style="padding:16px;text-align:center;color:#999;font-size:12px;">
      <p>&copy; ${new Date().getFullYear()} Modify. Todos os direitos reservados.</p>
      <p>Este é um email automático, não responda.</p>
    </div>
  </div>
</body></html>`;
}

function buildEmailText(userName: string, items: any[], coupons: any[], recoveryUrl: string): string {
  let text = `Oi ${userName},\n\nVocê deixou itens no seu carrinho!\n\n`;
  text += items.map((i: any) => `- ${i.product_name} (${i.quantity}x) - ${formatPrice(Number(i.price))}`).join('\n');
  if (coupons.length > 0) {
    text += '\n\n';
    text += coupons.map((c: any) => `Cupom da loja ${c.seller_name}: ${c.code} (${c.discount_type === 'percentage' ? `${c.discount_value}%` : formatPrice(c.discount_value)})`).join('\n');
  }
  text += '\n\nVolte ao seu carrinho: ' + recoveryUrl;
  return text;
}

// --- Main handler ---

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

    // 1. Find abandoned carts via RPC
    const { data: abandonedCarts, error: cartError } = await supabase
      .rpc('find_abandoned_carts');

    if (cartError) throw cartError;
    if (!abandonedCarts || abandonedCarts.length === 0) {
      return new Response(
        JSON.stringify({ success: true, sent: 0, message: 'No abandoned carts found' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    let sent = 0;

    for (const cart of abandonedCarts) {
      try {
        // 2. Get cart items
        const { data: items } = await supabase
          .from('shopping_cart_items')
          .select('*')
          .eq('cart_id', cart.cart_id);

        if (!items || items.length === 0) continue;

        // 3. Get unique seller IDs and their coupon configs
        const sellerIds = [...new Set(items.map((i: any) => i.seller_id))];
        const { data: sellers } = await supabase
          .from('seller_profiles')
          .select('id, brand_name, abandoned_cart_coupon_enabled, abandoned_cart_coupon_id, is_active, is_accepting_orders')
          .in('id', sellerIds);

        // 4. For enabled + active sellers, fetch their coupons
        const coupons: any[] = [];
        if (sellers) {
          for (const seller of sellers) {
            if (!seller.abandoned_cart_coupon_enabled || !seller.abandoned_cart_coupon_id) continue;
            if (!seller.is_active || !seller.is_accepting_orders) continue;

            const { data: coupon } = await supabase
              .from('coupons')
              .select('code, discount_type, discount_value, valid_until, min_purchase_amount, is_active')
              .eq('id', seller.abandoned_cart_coupon_id)
              .single();

            if (!coupon || !coupon.is_active) continue;
            if (coupon.valid_until && new Date(coupon.valid_until) < new Date()) continue;

            coupons.push({
              seller_name: seller.brand_name || 'a loja',
              code: coupon.code,
              discount_type: coupon.discount_type,
              discount_value: coupon.discount_value,
              valid_until: coupon.valid_until,
              min_purchase_amount: coupon.min_purchase_amount,
            });
          }
        }

        // 5. Build email HTML inline
        const recoveryUrl = `${APP_URL}/cart?recover=${cart.cart_recovery_token}`;
        const userName = cart.user_name || 'Cliente';
        const subject = 'Você esqueceu algo no carrinho 👀';
        const html = buildEmailHtml(userName, items, coupons, recoveryUrl);
        const text = buildEmailText(userName, items, coupons, recoveryUrl);

        // 6. Send via send-email edge function
        const { error: emailError } = await supabase.functions.invoke('send-email', {
          body: { to: cart.user_email, subject, html, text },
        });

        if (emailError) {
          console.error(`Failed to send email for cart ${cart.cart_id}:`, emailError);
          continue;
        }

        // 7. Record sent email
        await supabase.from('abandoned_cart_emails').insert({
          cart_id: cart.cart_id,
          user_id: cart.cart_user_id,
          cart_updated_at: cart.cart_updated_at,
          coupon_code: coupons.length > 0 ? coupons.map((c: any) => c.code).join(',') : null,
        });

        sent++;
      } catch (innerErr) {
        console.error(`Error processing cart ${cart.cart_id}:`, innerErr);
      }
    }

    // 8. Cleanup old empty carts (>30 days)
    await supabase.rpc('cleanup_old_carts');

    return new Response(
      JSON.stringify({ success: true, sent }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('check-abandoned-carts error:', err);
    return new Response(
      JSON.stringify({ success: false, error: (err as Error).message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
