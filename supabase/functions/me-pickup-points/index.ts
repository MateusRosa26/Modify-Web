// Edge Function: Busca o ponto de coleta/agência mais próximo do vendedor
// para o método de envio utilizado no pedido
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function jsonResponse(body: object, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

// Mapeamento de nome do serviço ME → informações da transportadora
function detectCarrier(serviceName: string | null, serviceId: string | null): {
  companyId: number | null;
  companyName: string;
  searchUrl: string;
  fallbackLabel: string;
} {
  const name = (serviceName ?? "").toLowerCase();
  const id = serviceId ?? "";

  // Correios (IDs: 1-7)
  if (
    name.includes("pac") ||
    name.includes("sedex") ||
    name.includes("carta registrada") ||
    ["1", "2", "3", "4", "5", "6", "7"].includes(id)
  ) {
    return {
      companyId: 1,
      companyName: "Correios",
      searchUrl: "https://www.correios.com.br/localize-sua-agencia",
      fallbackLabel: "Buscar agência dos Correios",
    };
  }

  // Jadlog (IDs: 8, 9)
  if (name.includes("jadlog") || ["8", "9"].includes(id)) {
    return {
      companyId: 2,
      companyName: "Jadlog",
      searchUrl: "https://www.jadlog.com.br/site/conteudo/filiais",
      fallbackLabel: "Buscar filial da Jadlog",
    };
  }

  // Loggi (IDs: 17, 23)
  if (name.includes("loggi") || ["17", "23"].includes(id)) {
    return {
      companyId: 6,
      companyName: "Loggi",
      searchUrl: "https://www.loggi.com",
      fallbackLabel: "Buscar ponto Loggi",
    };
  }

  // Azul Cargo (IDs: 15)
  if (name.includes("azul") || ["15"].includes(id)) {
    return {
      companyId: 7,
      companyName: "Azul Cargo",
      searchUrl: "https://www.voeazul.com.br/cargo",
      fallbackLabel: "Buscar ponto Azul Cargo",
    };
  }

  // LATAM Cargo (IDs: 16)
  if (name.includes("latam") || ["16"].includes(id)) {
    return {
      companyId: 14,
      companyName: "LATAM Cargo",
      searchUrl: "https://cargo.latam.com/br",
      fallbackLabel: "Buscar ponto LATAM Cargo",
    };
  }

  // Sequoia (ID: 20)
  if (name.includes("sequoia") || ["20"].includes(id)) {
    return {
      companyId: 20,
      companyName: "Sequoia",
      searchUrl: "https://www.sequoialog.com.br",
      fallbackLabel: "Buscar ponto Sequoia",
    };
  }

  // Genérico/desconhecido
  return {
    companyId: null,
    companyName: serviceName ?? "Transportadora",
    searchUrl: "",
    fallbackLabel: "Verificar ponto de coleta",
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const encryptionKey = Deno.env.get("TOKENS_ENCRYPTION_KEY");
    const env = Deno.env.get("ME_ENV") || "sandbox";
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

    if (!encryptionKey || !supabaseUrl || !supabaseServiceKey) {
      return jsonResponse({ error: "Server misconfigured" }, 500);
    }

    // 1. Autenticar usuário (vendedor)
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return jsonResponse({ error: "Unauthorized" }, 401);

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return jsonResponse({ error: "Unauthorized" }, 401);

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // 2. Ler body
    const { order_id } = await req.json() as { order_id: string };
    if (!order_id) return jsonResponse({ error: "order_id obrigatório" }, 400);

    // 3. Buscar pedido com dados de envio
    const { data: order, error: orderError } = await supabaseAdmin
      .from("orders")
      .select(`
        id,
        seller_id,
        order_shipments (
          id,
          me_service_id,
          me_service_name,
          origin_postal_code
        )
      `)
      .eq("id", order_id)
      .eq("user_id", user.id) // garante que é o vendedor dono do pedido ou...
      .maybeSingle();

    // Se não encontrar como comprador, buscar como vendedor
    let finalOrder = order;
    if (!finalOrder) {
      // Buscar seller_profile do usuário
      const { data: sellerProfile } = await supabaseAdmin
        .from("seller_profiles")
        .select("id")
        .eq("user_id", user.id)
        .single();

      if (sellerProfile) {
        const { data: sellerOrder } = await supabaseAdmin
          .from("orders")
          .select(`
            id,
            seller_id,
            order_shipments (
              id,
              me_service_id,
              me_service_name,
              origin_postal_code
            )
          `)
          .eq("id", order_id)
          .eq("seller_id", sellerProfile.id)
          .maybeSingle();

        finalOrder = sellerOrder;
      }
    }

    if (orderError || !finalOrder) {
      return jsonResponse({ error: "Pedido não encontrado" }, 404);
    }

    // 4. Extrair dados do envio
    const shipments = (finalOrder as any).order_shipments ?? [];
    const shipment = shipments[0] ?? null;

    const serviceId: string | null = shipment?.me_service_id ?? null;
    const serviceName: string | null = shipment?.me_service_name ?? null;
    const originCep: string | null = shipment?.origin_postal_code
      ? String(shipment.origin_postal_code).replace(/\D/g, "")
      : null;

    if (!originCep) {
      return jsonResponse({
        success: true,
        data: null,
        message: "CEP de origem do vendedor não disponível para este pedido.",
      }, 200);
    }

    // 5. Detectar transportadora
    const carrier = detectCarrier(serviceName, serviceId);

    // 6. Buscar token do Melhor Envio
    const { data: tokens, error: tokenError } = await supabaseAdmin
      .rpc("get_decrypted_me_tokens", { p_key: encryptionKey });

    if (tokenError || !tokens || tokens.length === 0 || !tokens[0]?.access_token) {
      console.warn("Token ME não encontrado, retornando apenas fallback");
      return jsonResponse({
        success: true,
        data: {
          carrier_name: carrier.companyName,
          origin_cep: originCep,
          agencies: [],
          fallback_url: carrier.searchUrl,
          fallback_label: carrier.fallbackLabel,
          maps_search_url: buildMapsSearchUrl(carrier.companyName, originCep),
        },
      }, 200);
    }

    const accessToken = tokens[0].access_token;
    const baseUrl = env === "production"
      ? "https://melhorenvio.com.br"
      : "https://sandbox.melhorenvio.com.br";

    // 7. Chamar ME API para buscar agências próximas
    let agencies: object[] = [];
    try {
      const params = new URLSearchParams({ postal_code: originCep });
      if (carrier.companyId !== null) {
        params.set("company_id", String(carrier.companyId));
      }

      const agenciesRes = await fetch(
        `${baseUrl}/api/v2/me/agencies?${params.toString()}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
            Accept: "application/json",
            "User-Agent": "Modify-Web/1.0 (contato@modifybr.com.br)",
          },
        },
      );

      if (agenciesRes.ok) {
        const raw = await agenciesRes.json();
        // A API pode retornar array ou objeto paginado { data: [...] }
        if (Array.isArray(raw)) {
          agencies = raw;
        } else if (raw?.data && Array.isArray(raw.data)) {
          agencies = raw.data;
        } else if (typeof raw === "object" && raw !== null) {
          // Pode ser objeto indexado
          agencies = Object.values(raw).filter((v) => typeof v === "object");
        }
      } else {
        console.warn("ME agencies endpoint retornou:", agenciesRes.status);
      }
    } catch (err) {
      console.warn("Erro ao chamar ME agencies API:", err);
    }

    // 8. Retornar resultado
    return jsonResponse({
      success: true,
      data: {
        carrier_name: carrier.companyName,
        service_name: serviceName,
        origin_cep: originCep,
        agencies, // lista de agências da ME (pode ser vazia)
        fallback_url: carrier.searchUrl,
        fallback_label: carrier.fallbackLabel,
        maps_search_url: buildMapsSearchUrl(carrier.companyName, originCep),
      },
    }, 200);

  } catch (error) {
    console.error("Erro em me-pickup-points:", error);
    return jsonResponse({
      error: error instanceof Error ? error.message : "Erro interno do servidor",
    }, 500);
  }
});

/** Gera uma URL de busca no Google Maps para encontrar a transportadora mais próxima do CEP */
function buildMapsSearchUrl(carrierName: string, cep: string): string {
  const query = encodeURIComponent(`${carrierName} ${cep}`);
  return `https://www.google.com/maps/search/${query}`;
}
