import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { buyerAbandonedCartTemplate } from '../_shared/email/templates/buyer-abandoned-cart.ts';
import type { AbandonedCartItem, AbandonedCartCoupon } from '../_shared/email/templates/buyer-abandoned-cart.ts';
import { APP_URL } from '../_shared/email/layout.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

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

        // 5. Build email via template
        const recoveryUrl = `${APP_URL}/?recover=${cart.cart_recovery_token}`;
        const userName = cart.user_name || 'Cliente';

        const templateItems: AbandonedCartItem[] = items.map((item: any) => ({
          product_name: item.product_name,
          product_image: item.product_image || '',
          price: Number(item.price),
          seller_name: item.seller_name || '',
          color_name: item.color_name || undefined,
          size: item.size || undefined,
          quantity: item.quantity,
        }));

        const templateCoupons: AbandonedCartCoupon[] = coupons.map((c: any) => ({
          seller_name: c.seller_name,
          code: c.code,
          discount_type: c.discount_type,
          discount_value: c.discount_value,
          valid_until: c.valid_until || undefined,
          min_purchase_amount: c.min_purchase_amount || undefined,
        }));

        const { subject, html, text } = buyerAbandonedCartTemplate({
          nome_cliente: userName,
          items: templateItems,
          coupons: templateCoupons,
          recovery_url: recoveryUrl,
        });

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
