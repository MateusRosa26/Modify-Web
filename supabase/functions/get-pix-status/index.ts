/**
 * Edge Function: get-pix-status
 * Public endpoint (no auth required) — validates via pix_access_token.
 * Returns PIX order data for the dedicated payment page.
 */

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function jsonResponse(body: object, status: number) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const { order_id, token } = await req.json() as { order_id?: string; token?: string };

    if (!order_id || !token) {
      return jsonResponse({ error: "Missing order_id or token" }, 400);
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data, error } = await supabaseAdmin.rpc("get_pix_order_by_token", {
      p_order_id: order_id,
      p_token: token,
    });

    if (error || !data || data.length === 0) {
      return jsonResponse({ error: "Pedido não encontrado" }, 404);
    }

    return jsonResponse({ success: true, order: data[0] }, 200);
  } catch (err) {
    console.error("Erro em get-pix-status:", err);
    return jsonResponse({ error: "Erro interno" }, 500);
  }
});
