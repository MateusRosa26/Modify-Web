/**
 * Edge Function: nuvemshop-oauth-start
 * Generates Nuvemshop OAuth authorization URL for the seller.
 * Requires authenticated seller (JWT).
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
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  try {
    // 1. Authenticate seller
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return jsonResponse({ error: "Unauthorized" }, 401);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return jsonResponse({ error: "Unauthorized" }, 401);

    // 2. Get seller_id
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: seller } = await supabaseAdmin
      .from("seller_profiles")
      .select("id")
      .eq("user_id", user.id)
      .single();

    if (!seller) return jsonResponse({ error: "Perfil de vendedor não encontrado" }, 404);

    // 3. Generate state and save it
    const state = crypto.randomUUID();
    await supabaseAdmin.from("pending_oauth_states").insert({
      state,
      seller_id: seller.id,
      platform: "nuvemshop",
    });

    // 4. Build authorization URL
    const appId = Deno.env.get("NUVEMSHOP_APP_ID");
    if (!appId) return jsonResponse({ error: "NUVEMSHOP_APP_ID not configured" }, 500);

    const callbackUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/nuvemshop-oauth-callback`;

    const authUrl = `https://www.tiendanube.com/apps/${appId}/authorize?response_type=code&scope=read_products&state=${state}&redirect_uri=${encodeURIComponent(callbackUrl)}`;

    console.log("NS OAuth started for seller:", seller.id);
    return jsonResponse({ auth_url: authUrl }, 200);

  } catch (error) {
    console.error("Erro em nuvemshop-oauth-start:", error);
    return jsonResponse({ error: "Erro interno" }, 500);
  }
});
