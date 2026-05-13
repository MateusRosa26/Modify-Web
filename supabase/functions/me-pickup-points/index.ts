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

// Mesma estrutura usada em me-carrier-agencies/index.ts — mantém os dois fluxos
// (ShippingSettings via banco e OrderDetailsModal via on-demand) alinhados.
interface NormalizedAgency {
  name: string;
  address: string;
  city: string;
  state: string;
  postal_code: string;
  phone?: string;
}

// Mapeamento de nome do serviço ME → informações da transportadora.
// me_service_name no banco agora é salvo como "Empresa — Serviço" (ex: "Jadlog — Express").
// Para compatibilidade com dados antigos, checamos tanto nome da empresa quanto IDs numéricos.
// IDs de serviço do Melhor Envio podem mudar; o nome da empresa é a fonte mais confiável.
function detectCarrier(serviceName: string | null, serviceId: string | null): {
  companyId: number | null;
  companyName: string;
  searchUrl: string;
  fallbackLabel: string;
} {
  const name = (serviceName ?? "").toLowerCase();
  const id = serviceId ? String(serviceId).trim() : "";
  const idNum = parseInt(id, 10);

  // ─── PASSO 1: Detecção por NOME (prioridade — o nome é confiável) ─────────
  // IDs do Melhor Envio podem ser reutilizados entre transportadoras;
  // ex: ID 31 já foi Jadlog e agora é Loggi Express.
  // O nome (salvo como "Empresa — Serviço") é a fonte mais confiável.

  if (name.includes("loggi")) {
    return { companyId: 6, companyName: "Loggi", searchUrl: "https://www.loggi.com/rastreamento", fallbackLabel: "Buscar ponto Loggi" };
  }
  if (name.includes("jadlog")) {
    return { companyId: 2, companyName: "Jadlog", searchUrl: "https://www.jadlog.com.br/site/conteudo/filiais", fallbackLabel: "Buscar filial da Jadlog" };
  }
  if (name.includes("correio") || name.includes("sedex") || name.includes("mini envios") || name.includes("carta registrada")) {
    return { companyId: 1, companyName: "Correios", searchUrl: "https://www.correios.com.br/localize-sua-agencia", fallbackLabel: "Buscar agência dos Correios" };
  }
  // "pac" sozinho pode conflitar com "Jadlog Package", então checar que NÃO é jadlog
  if (name.includes("pac") && !name.includes("jadlog") && !name.includes("package")) {
    return { companyId: 1, companyName: "Correios", searchUrl: "https://www.correios.com.br/localize-sua-agencia", fallbackLabel: "Buscar agência dos Correios" };
  }
  if (name.includes("azul")) {
    return { companyId: 7, companyName: "Azul Cargo", searchUrl: "https://www.voeazul.com.br/cargo/rastreamento", fallbackLabel: "Buscar ponto Azul Cargo" };
  }
  if (name.includes("latam")) {
    return { companyId: 14, companyName: "LATAM Cargo", searchUrl: "https://cargo.latam.com/br/rastreio", fallbackLabel: "Buscar ponto LATAM Cargo" };
  }
  if (name.includes("sequoia")) {
    return { companyId: 20, companyName: "Sequoia", searchUrl: "https://www.sequoialog.com.br/rastreio", fallbackLabel: "Buscar ponto Sequoia" };
  }
  if (name.includes("j&t") || name.includes("jet")) {
    return { companyId: null, companyName: "J&T Express", searchUrl: "https://www.jtexpress.com.br/rastreamento", fallbackLabel: "Buscar ponto J&T Express" };
  }
  if (name.includes("buslog")) {
    return { companyId: null, companyName: "Buslog", searchUrl: "https://www.buslog.com.br", fallbackLabel: "Buscar ponto Buslog" };
  }
  if (name.includes("tnt")) {
    return { companyId: null, companyName: "TNT", searchUrl: "https://www.tnt.com/express/pt_br/site/home.html", fallbackLabel: "Buscar ponto TNT" };
  }
  if (name.includes("via brasil")) {
    return { companyId: null, companyName: "Via Brasil", searchUrl: "https://www.viabrasiltransportes.com.br", fallbackLabel: "Buscar ponto Via Brasil" };
  }

  // ─── PASSO 2: Fallback por ID (só se o nome não identificou) ──────────────
  // Usado para pedidos antigos que não têm me_service_name salvo.

  if ([1, 2, 3, 4, 5, 6, 7, 19].includes(idNum)) {
    return { companyId: 1, companyName: "Correios", searchUrl: "https://www.correios.com.br/localize-sua-agencia", fallbackLabel: "Buscar agência dos Correios" };
  }
  if ([8, 9, 18, 27].includes(idNum)) {
    return { companyId: 2, companyName: "Jadlog", searchUrl: "https://www.jadlog.com.br/site/conteudo/filiais", fallbackLabel: "Buscar filial da Jadlog" };
  }
  if ([17, 23, 31].includes(idNum)) {
    return { companyId: 6, companyName: "Loggi", searchUrl: "https://www.loggi.com/rastreamento", fallbackLabel: "Buscar ponto Loggi" };
  }
  if ([12, 15].includes(idNum)) {
    return { companyId: 7, companyName: "Azul Cargo", searchUrl: "https://www.voeazul.com.br/cargo/rastreamento", fallbackLabel: "Buscar ponto Azul Cargo" };
  }
  if ([13, 16].includes(idNum)) {
    return { companyId: 14, companyName: "LATAM Cargo", searchUrl: "https://cargo.latam.com/br/rastreio", fallbackLabel: "Buscar ponto LATAM Cargo" };
  }
  if ([20, 21].includes(idNum)) {
    return { companyId: 20, companyName: "Sequoia", searchUrl: "https://www.sequoialog.com.br/rastreio", fallbackLabel: "Buscar ponto Sequoia" };
  }
  if ([24, 25, 26].includes(idNum)) {
    return { companyId: null, companyName: "J&T Express", searchUrl: "https://www.jtexpress.com.br/rastreamento", fallbackLabel: "Buscar ponto J&T Express" };
  }
  if ([29, 30].includes(idNum)) {
    return { companyId: null, companyName: "Buslog", searchUrl: "https://www.buslog.com.br", fallbackLabel: "Buscar ponto Buslog" };
  }
  if (idNum === 22) {
    return { companyId: null, companyName: "TNT", searchUrl: "https://www.tnt.com/express/pt_br/site/home.html", fallbackLabel: "Buscar ponto TNT" };
  }
  if ([10, 11, 14].includes(idNum)) {
    return { companyId: null, companyName: "Via Brasil", searchUrl: "https://www.viabrasiltransportes.com.br", fallbackLabel: "Buscar ponto Via Brasil" };
  }

  // Genérico/desconhecido
  console.warn(
    `[me-pickup-points] Transportadora não mapeada: service_id="${id}" service_name="${serviceName}"`,
  );
  return {
    companyId: null,
    companyName: "Transportadora",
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
    const shipments = (finalOrder as Record<string, unknown>).order_shipments as Record<string, unknown>[] ?? [];
    const shipment = shipments[0] ?? null;

    const serviceId: string | null = shipment?.me_service_id ?? null;
    const serviceName: string | null = shipment?.me_service_name ?? null;

    // Buscar CEP ATUAL do vendedor cadastrado no nosso site (prioridade sobre order_shipments)
    // Isso garante que os pontos de coleta reflitam o endereço real do vendedor,
    // não o endereço da conta do Melhor Envio ou um CEP desatualizado.
    let originCep: string | null = null;
    const sellerId = (finalOrder as Record<string, unknown>).seller_id as string | null;

    if (sellerId) {
      // 1ª prioridade: seller_addresses (endereço comercial do vendedor no nosso site)
      const { data: sellerAddr } = await supabaseAdmin
        .from("seller_addresses")
        .select("postal_code")
        .eq("seller_id", sellerId)
        .eq("is_default", true)
        .eq("is_active", true)
        .maybeSingle();

      if (sellerAddr?.postal_code) {
        originCep = String(sellerAddr.postal_code).replace(/\D/g, "");
        console.log(`[me-pickup-points] Usando CEP do seller_addresses: ${originCep}`);
      } else {
        // 2ª prioridade: endereço pessoal do usuário vendedor
        const { data: sellerProfile } = await supabaseAdmin
          .from("seller_profiles")
          .select("user_id")
          .eq("id", sellerId)
          .maybeSingle();

        if (sellerProfile?.user_id) {
          const { data: userAddr } = await supabaseAdmin
            .from("addresses")
            .select("postal_code")
            .eq("user_id", sellerProfile.user_id)
            .eq("is_default", true)
            .eq("is_active", true)
            .maybeSingle();

          if (userAddr?.postal_code) {
            originCep = String(userAddr.postal_code).replace(/\D/g, "");
            console.log(`[me-pickup-points] Usando CEP do addresses do vendedor: ${originCep}`);
          }
        }
      }
    }

    // 3ª prioridade (fallback): CEP salvo no order_shipments na criação do pedido
    if (!originCep && shipment?.origin_postal_code) {
      originCep = String(shipment.origin_postal_code).replace(/\D/g, "");
      console.log(`[me-pickup-points] Fallback: usando CEP do order_shipments: ${originCep}`);
    }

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
          fallback_url: carrier.searchUrl || buildCarrierSearchUrl(carrier.companyName, originCep),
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
    let agencies: NormalizedAgency[] = [];
    try {
      const params = new URLSearchParams({ postal_code: originCep });
      if (carrier.companyId !== null) {
        params.set("company", String(carrier.companyId));
      }

      const agenciesRes = await fetch(
        `${baseUrl}/api/v2/me/shipment/agencies?${params.toString()}`,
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

      const contentType = agenciesRes.headers.get("content-type") ?? "";
      const isJson = contentType.includes("application/json") || contentType.includes("text/json");

      if (!agenciesRes.ok) {
        const bodySnippet = await agenciesRes.text().then((t) => t.slice(0, 200));
        console.warn(
          `[me-pickup-points] ME agencies HTTP ${agenciesRes.status}: content-type="${contentType}" body="${bodySnippet}"`,
        );
      } else if (!isJson) {
        // API retornou 200 mas com HTML — endpoint pode ter mudado ou token rejeitado com redirect
        const bodySnippet = await agenciesRes.text().then((t) => t.slice(0, 200));
        console.warn(
          `[me-pickup-points] ME agencies retornou content-type não-JSON: "${contentType}". ` +
            `Primeiros 200 chars: "${bodySnippet}"`,
        );
      } else {
        const raw = await agenciesRes.json();
        let rawAgencies: Record<string, unknown>[] = [];
        if (Array.isArray(raw)) {
          rawAgencies = raw;
        } else if (raw?.data && Array.isArray(raw.data)) {
          rawAgencies = raw.data;
        } else if (typeof raw === "object" && raw !== null) {
          rawAgencies = Object.values(raw).filter(
            (v): v is Record<string, unknown> => typeof v === "object" && v !== null,
          );
        }
        agencies = rawAgencies.map(normalizeAgency);
        console.log(`[me-pickup-points] ME agencies retornou ${agencies.length} agência(s) para CEP ${originCep}`);
      }
    } catch (err) {
      console.warn("[me-pickup-points] Erro inesperado ao chamar ME agencies API:", err);
    }

    // 7.1. Ordenar agências por proximidade ao CEP do vendedor
    // CEPs brasileiros: os primeiros dígitos indicam região/cidade.
    // Quanto mais dígitos iniciais em comum, mais próximo.
    if (agencies.length > 1) {
      agencies.sort((a, b) => {
        const cepA = extractAgencyCep(a);
        const cepB = extractAgencyCep(b);
        const distA = cepDistance(originCep!, cepA);
        const distB = cepDistance(originCep!, cepB);
        return distA - distB;
      });
      console.log(`[me-pickup-points] Agências reordenadas por proximidade ao CEP ${originCep}`);
    }

    // 8. Retornar resultado (já ordenado, frontend pega os 3 primeiros)
    return jsonResponse({
      success: true,
      data: {
        carrier_name: carrier.companyName,
        service_name: serviceName,
        origin_cep: originCep,
        agencies,
        fallback_url: carrier.searchUrl || buildCarrierSearchUrl(carrier.companyName, originCep),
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

/** Gera URL de busca no Google Maps para a transportadora mais próxima do CEP */
function buildMapsSearchUrl(carrierName: string, cep: string): string {
  // Formatar CEP com hífen para melhor resultado no Maps (ex: 01310-100)
  const cepFormatted = cep.length === 8
    ? `${cep.slice(0, 5)}-${cep.slice(5)}`
    : cep;
  const query = encodeURIComponent(`${carrierName} próximo ao CEP ${cepFormatted}`);
  return `https://www.google.com/maps/search/${query}`;
}

/** Gera URL de localização da transportadora com CEP pré-preenchido quando disponível */
function buildCarrierSearchUrl(carrierName: string, cep: string): string {
  switch (carrierName) {
    case "Correios":
      return buildMapsSearchUrl("agência dos Correios", cep);
    case "Jadlog":
      return buildMapsSearchUrl("Jadlog Filial", cep);
    default:
      return buildMapsSearchUrl(carrierName, cep);
  }
}

/** Extrai o CEP de uma agência já normalizada (campo flat postal_code) */
function extractAgencyCep(agency: NormalizedAgency): string {
  return String(agency.postal_code ?? "").replace(/\D/g, "");
}

/**
 * Achata a estrutura aninhada que a API ME retorna em campos string flat.
 * ME retorna address como objeto: { address: "rua", number: "123",
 *   city: { city: "Nome" }, state: { abbreviation: "UF" }, postal_code: "..." }
 * Renderizar isso direto no React produz "[object Object]". Aqui normalizamos
 * usando a mesma lógica de supabase/functions/me-carrier-agencies/index.ts.
 */
function normalizeAgency(raw: Record<string, unknown>): NormalizedAgency {
  const addr = (raw.address as Record<string, unknown>) ?? {};
  const cityObj = addr.city as Record<string, unknown> | string | null;
  const stateObj = addr.state as Record<string, unknown> | string | null;
  const phoneObj = raw.phone as Record<string, unknown> | string | null;

  const street = String(addr.address ?? addr.street ?? addr.street_address ?? "");
  const number = addr.number ? String(addr.number) : "";
  const fullAddress = number ? `${street}, ${number}` : street;

  const city = typeof cityObj === "object" && cityObj !== null
    ? String(cityObj.city ?? cityObj.name ?? "")
    : String(cityObj ?? "");

  const state = typeof stateObj === "object" && stateObj !== null
    ? String(stateObj.abbreviation ?? stateObj.state_abbr ?? stateObj.uf ?? "")
    : String(stateObj ?? "");

  const phone = typeof phoneObj === "object" && phoneObj !== null
    ? String(phoneObj.number ?? phoneObj.phone ?? "")
    : typeof phoneObj === "string" ? phoneObj : "";

  return {
    name: String(raw.name ?? raw.company_name ?? "Agência"),
    address: fullAddress,
    city,
    state,
    postal_code: String(addr.postal_code ?? addr.zip ?? "").replace(/\D/g, ""),
    ...(phone && !/^0+$/.test(phone) ? { phone } : {}),
  };
}

/**
 * Calcula "distância" entre dois CEPs brasileiros baseado nos dígitos em comum.
 * CEPs com mais dígitos iniciais iguais são mais próximos geograficamente.
 * Retorna um número menor = mais próximo.
 */
function cepDistance(originCep: string, agencyCep: string): number {
  if (!agencyCep || agencyCep.length < 5) return 99999999; // CEP inválido → vai pro final
  // Quantos dígitos iniciais são iguais?
  let matching = 0;
  const len = Math.min(originCep.length, agencyCep.length);
  for (let i = 0; i < len; i++) {
    if (originCep[i] === agencyCep[i]) {
      matching++;
    } else {
      break;
    }
  }
  // Diferença numérica absoluta como desempate
  const numDiff = Math.abs(parseInt(originCep, 10) - parseInt(agencyCep, 10));
  // Priorizar mais dígitos em comum (8 - matching → menor = melhor), com numDiff como tiebreaker
  return (8 - matching) * 10000000 + numDiff;
}
