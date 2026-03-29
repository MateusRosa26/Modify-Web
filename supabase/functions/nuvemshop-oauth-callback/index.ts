/**
 * Edge Function: nuvemshop-oauth-callback
 * Receives OAuth redirect from Nuvemshop, exchanges code for token, saves integration.
 * Public endpoint (no JWT) — authentication via pending_oauth_states.
 */

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const APP_URL = Deno.env.get("VITE_APP_URL") || Deno.env.get("APP_URL") || "https://www.modifybr.com.br";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
      },
    });
  }

  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const errorParam = url.searchParams.get("error");

  const htmlResponse = (connected: boolean, errorMsg?: string) => {
    const data = JSON.stringify({ type: 'nuvemshop-oauth-result', connected, error: errorMsg });
    return new Response(
      `<!DOCTYPE html><html><head><title>Conectando...</title></head><body>
      <p style="font-family:sans-serif;text-align:center;margin-top:40vh">
        ${connected ? 'Conectado! Fechando...' : (errorMsg || 'Erro. Fechando...')}
      </p>
      <script>
        if (window.opener) {
          window.opener.postMessage(${data}, '*');
        }
        setTimeout(function() { window.close(); }, 500);
      </script>
      </body></html>`,
      { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
    );
  };

  const redirectError = (msg: string) => htmlResponse(false, msg);
  const redirectSuccess = () => htmlResponse(true);

  // Handle error from NS
  if (errorParam) {
    console.error("NS OAuth error:", errorParam);
    return redirectError("Autorização negada pela Nuvemshop");
  }

  if (!code || !state) {
    return redirectError("Parâmetros inválidos");
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // 1. Validate state and get seller_id
    const { data: oauthState, error: stateError } = await supabaseAdmin
      .from("pending_oauth_states")
      .select("seller_id, created_at")
      .eq("state", state)
      .eq("platform", "nuvemshop")
      .single();

    if (stateError || !oauthState) {
      return redirectError("Link de autorização inválido ou expirado");
    }

    // Check TTL (10 minutes)
    const stateAge = Date.now() - new Date(oauthState.created_at).getTime();
    if (stateAge > 10 * 60 * 1000) {
      await supabaseAdmin.from("pending_oauth_states").delete().eq("state", state);
      return redirectError("Link de autorização expirado. Tente novamente.");
    }

    // Delete state (one-time use)
    await supabaseAdmin.from("pending_oauth_states").delete().eq("state", state);

    const sellerId = oauthState.seller_id;

    // 2. Validate env vars
    const appId = Deno.env.get("NUVEMSHOP_APP_ID");
    const clientSecret = Deno.env.get("NUVEMSHOP_CLIENT_SECRET");
    const encKey = Deno.env.get("TOKENS_ENCRYPTION_KEY");
    if (!appId || !clientSecret || !encKey) {
      console.error("Missing env vars: NUVEMSHOP_APP_ID, NUVEMSHOP_CLIENT_SECRET, or TOKENS_ENCRYPTION_KEY");
      return redirectError("Erro de configuração do servidor");
    }

    // 3. Exchange code for token
    const tokenRes = await fetch("https://www.tiendanube.com/apps/authorize/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: appId,
        client_secret: clientSecret,
        grant_type: "authorization_code",
        code,
      }),
    });

    if (!tokenRes.ok) {
      const errorData = await tokenRes.text();
      console.error("NS token exchange failed:", tokenRes.status, errorData);
      return redirectError("Erro ao conectar com a Nuvemshop. Tente novamente.");
    }

    const tokenData = await tokenRes.json() as {
      access_token: string;
      token_type: string;
      scope: string;
      user_id: number; // This is the store_id
    };

    const storeId = String(tokenData.user_id);
    const accessToken = tokenData.access_token;

    // 4. Fetch store name
    let storeName = "Loja Nuvemshop";
    try {
      const storeRes = await fetch(`https://api.nuvemshop.com.br/2025-03/${storeId}/store`, {
        headers: {
          // IMPORTANT: Nuvemshop uses "Authentication" (not "Authorization") and lowercase "bearer"
          "Authentication": `bearer ${accessToken}`,
          "User-Agent": "Modify (https://www.modifybr.com.br)",
          "Content-Type": "application/json",
        },
      });
      if (storeRes.ok) {
        const storeData = await storeRes.json() as { name?: { pt?: string } };
        storeName = storeData.name?.pt || storeName;
      }
    } catch (e) {
      console.error("Failed to fetch store name (non-blocking):", e);
    }

    // 5. Encrypt token and save/update integration
    const { error: upsertError } = await supabaseAdmin.rpc("upsert_seller_integration", {
      p_seller_id: sellerId,
      p_platform: "nuvemshop",
      p_store_id: storeId,
      p_store_name: storeName,
      p_token: accessToken,
      p_key: encKey,
    });

    if (upsertError) {
      console.error("Failed to save integration:", upsertError);
      return redirectError("Erro ao salvar conexão. Tente novamente.");
    }

    // 6. Clean up old states for this seller
    await supabaseAdmin
      .from("pending_oauth_states")
      .delete()
      .eq("seller_id", sellerId)
      .eq("platform", "nuvemshop");

    console.log(`NS OAuth complete: seller=${sellerId}, store=${storeId} (${storeName})`);
    return redirectSuccess();

  } catch (error) {
    console.error("Erro em nuvemshop-oauth-callback:", error);
    return redirectError("Erro interno. Tente novamente.");
  }
});
