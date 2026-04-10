// Edge Function: Busca agências de TODAS as transportadoras e grava em seller_addresses.nearby_agencies
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function jsonResponse(body: object, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

// Todas as 10 transportadoras — chaves em lowercase exato
const CARRIER_MAP: Record<
  string,
  {
    companyId: number | null;
    label: string;
    searchUrl: string;
    fallbackLabel: string;
  }
> = {
  correios: {
    companyId: 1,
    label: "Correios",
    searchUrl: "https://www.correios.com.br/localize-sua-agencia",
    fallbackLabel: "Buscar agência dos Correios",
  },
  jadlog: {
    companyId: 2,
    label: "Jadlog",
    searchUrl: "https://www.jadlog.com.br/site/conteudo/filiais",
    fallbackLabel: "Buscar filial da Jadlog",
  },
  loggi: {
    companyId: 6,
    label: "Loggi",
    searchUrl: "https://www.loggi.com/rastreamento",
    fallbackLabel: "Buscar ponto Loggi",
  },
  "azul cargo": {
    companyId: 7,
    label: "Azul Cargo",
    searchUrl: "https://www.voeazul.com.br/cargo/rastreamento",
    fallbackLabel: "Buscar ponto Azul Cargo",
  },
  "latam cargo": {
    companyId: 14,
    label: "LATAM Cargo",
    searchUrl: "https://cargo.latam.com/br/rastreio",
    fallbackLabel: "Buscar ponto LATAM Cargo",
  },
  sequoia: {
    companyId: 20,
    label: "Sequoia",
    searchUrl: "https://www.sequoialog.com.br/rastreio",
    fallbackLabel: "Buscar ponto Sequoia",
  },
  "j&t express": {
    companyId: null,
    label: "J&T Express",
    searchUrl: "https://www.jtexpress.com.br/rastreamento",
    fallbackLabel: "Buscar ponto J&T Express",
  },
  buslog: {
    companyId: null,
    label: "Buslog",
    searchUrl: "https://www.buslog.com.br",
    fallbackLabel: "Buscar ponto Buslog",
  },
  tnt: {
    companyId: null,
    label: "TNT",
    searchUrl: "https://www.tnt.com/express/pt_br/site/home.html",
    fallbackLabel: "Buscar ponto TNT",
  },
  "via brasil": {
    companyId: null,
    label: "Via Brasil",
    searchUrl: "https://www.viabrasiltransportes.com.br",
    fallbackLabel: "Buscar ponto Via Brasil",
  },
};

// --- Interfaces para o JSONB gravado no DB ---

interface NormalizedAgency {
  name: string;
  address: string; // flat string
  city: string;
  state: string;
  postal_code: string;
  phone?: string;
}

interface CarrierData {
  agencies: NormalizedAgency[];
  fallback_url: string;
  fallback_label: string;
  maps_search_url: string;
}

interface NearbyAgenciesPayload {
  fetched_at: string;
  origin_cep: string;
  carriers: Record<string, CarrierData>;
}

// --- Main handler ---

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

    // 1. Parse body — postal_code obrigatório
    let body: { postal_code?: string };
    try {
      body = await req.json();
    } catch {
      return jsonResponse({ error: "Body JSON inválido" }, 400);
    }

    const postalCode = body.postal_code?.replace(/\D/g, "");
    if (!postalCode || postalCode.length !== 8) {
      return jsonResponse(
        { error: "postal_code é obrigatório (8 dígitos)" },
        400,
      );
    }

    // 2. Autenticar vendedor via Authorization header
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return jsonResponse({ error: "Unauthorized" }, 401);

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) return jsonResponse({ error: "Unauthorized" }, 401);

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // 3. Buscar seller_profiles.id
    const { data: sellerProfile } = await supabaseAdmin
      .from("seller_profiles")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!sellerProfile) {
      return jsonResponse(
        { error: "Perfil de vendedor não encontrado" },
        404,
      );
    }

    // 4. Buscar token do Melhor Envio via RPC
    const { data: tokens, error: tokenError } = await supabaseAdmin.rpc(
      "get_decrypted_me_tokens",
      { p_key: encryptionKey },
    );

    const accessToken =
      !tokenError && tokens?.length > 0 ? tokens[0]?.access_token : null;

    const baseUrl =
      env === "production"
        ? "https://melhorenvio.com.br"
        : "https://sandbox.melhorenvio.com.br";

    // 5. Buscar agências para TODAS as 10 transportadoras em paralelo
    const carrierEntries = Object.entries(CARRIER_MAP);

    const carrierResults = await Promise.all(
      carrierEntries.map(async ([key, info]): Promise<[string, CarrierData]> => {
        const mapsUrl = buildMapsSearchUrl(info.label, postalCode);
        const carrierData: CarrierData = {
          agencies: [],
          fallback_url: info.searchUrl || mapsUrl,
          fallback_label: info.fallbackLabel,
          maps_search_url: mapsUrl,
        };

        // Sem companyId ou sem token → só fallback URLs
        if (info.companyId === null || !accessToken) {
          return [key, carrierData];
        }

        try {
          const params = new URLSearchParams({
            postal_code: postalCode,
            company: String(info.companyId),
          });

          const res = await fetch(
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

          if (!res.ok) {
            console.warn(
              `[me-carrier-agencies] ${info.label}: HTTP ${res.status}`,
            );
            return [key, carrierData];
          }

          const contentType = res.headers.get("content-type") ?? "";
          if (!contentType.includes("application/json")) {
            console.warn(
              `[me-carrier-agencies] ${info.label}: resposta não-JSON`,
            );
            return [key, carrierData];
          }

          const raw = await res.json();
          let agencies: Record<string, unknown>[] = [];
          if (Array.isArray(raw)) {
            agencies = raw;
          } else if (raw?.data && Array.isArray(raw.data)) {
            agencies = raw.data;
          } else if (typeof raw === "object" && raw !== null) {
            agencies = Object.values(raw).filter(
              (v) => typeof v === "object" && v !== null,
            ) as Record<string, unknown>[];
          }

          // 6. Ordenar por proximidade ao CEP e limitar a 3
          agencies.sort((a, b) => {
            const cepA = extractCep(a);
            const cepB = extractCep(b);
            return cepDistance(postalCode, cepA) - cepDistance(postalCode, cepB);
          });

          carrierData.agencies = agencies.slice(0, 3).map(normalizeAgency);

          console.log(
            `[me-carrier-agencies] ${info.label}: ${agencies.length} agência(s), gravando ${carrierData.agencies.length}`,
          );
        } catch (err) {
          console.warn(
            `[me-carrier-agencies] Erro ao buscar ${info.label}:`,
            err,
          );
        }

        return [key, carrierData];
      }),
    );

    // Montar o objeto Record<string, CarrierData>
    const carriersRecord: Record<string, CarrierData> = {};
    for (const [key, data] of carrierResults) {
      carriersRecord[key] = data;
    }

    const payload: NearbyAgenciesPayload = {
      fetched_at: new Date().toISOString(),
      origin_cep: postalCode,
      carriers: carriersRecord,
    };

    // 7. Gravar em seller_addresses.nearby_agencies (endereço padrão ativo)
    const { data: updated, error: updateError } = await supabaseAdmin
      .from("seller_addresses")
      .update({ nearby_agencies: payload })
      .eq("seller_id", sellerProfile.id)
      .eq("is_default", true)
      .eq("is_active", true)
      .select("id");

    if (updateError) {
      console.error(
        "[me-carrier-agencies] Erro ao gravar nearby_agencies:",
        updateError,
      );
      return jsonResponse(
        { error: "Erro ao salvar agências no banco de dados" },
        500,
      );
    }

    // 8. Verificar se o update realmente escreveu algo
    if (!updated || updated.length === 0) {
      console.warn(
        "[me-carrier-agencies] Update não afetou nenhuma linha — seller_addresses não encontrado",
      );
      return jsonResponse(
        {
          error:
            "Endereço padrão não encontrado. Cadastre um endereço ativo antes de buscar agências.",
        },
        404,
      );
    }

    // 9. Sucesso
    return jsonResponse({ success: true }, 200);
  } catch (error) {
    console.error("[me-carrier-agencies] Erro:", error);
    return jsonResponse(
      { error: error instanceof Error ? error.message : "Erro interno" },
      500,
    );
  }
});

// --- Helper functions ---

function normalizeAgency(raw: Record<string, unknown>): NormalizedAgency {
  const addr = (raw.address as Record<string, unknown>) ?? {};

  // ME API retorna city/state como objetos: { city: { city: "Nome" }, state: { abbreviation: "UF" } }
  const cityObj = addr.city as Record<string, unknown> | string | null;
  const stateObj = addr.state as Record<string, unknown> | string | null;
  const phoneObj = raw.phone as Record<string, unknown> | string | null;

  // Extrair street + number
  const street = String(addr.address ?? addr.street ?? addr.street_address ?? "");
  const number = addr.number ? String(addr.number) : "";
  const fullAddress = number ? `${street}, ${number}` : street;

  // Extrair city (pode ser objeto ou string)
  const city = typeof cityObj === "object" && cityObj !== null
    ? String(cityObj.city ?? cityObj.name ?? "")
    : String(cityObj ?? "");

  // Extrair state (pode ser objeto ou string)
  const state = typeof stateObj === "object" && stateObj !== null
    ? String(stateObj.abbreviation ?? stateObj.state_abbr ?? stateObj.uf ?? "")
    : String(stateObj ?? "");

  // Extrair phone (pode ser objeto ou string)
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

function extractCep(agency: Record<string, unknown>): string {
  const addr = (agency.address as Record<string, unknown>) ?? {};
  const cep = addr.postal_code ?? agency.postal_code ?? "";
  return String(cep).replace(/\D/g, "");
}

function cepDistance(origin: string, target: string): number {
  if (!target || target.length < 5) return 99999999;
  let matching = 0;
  const len = Math.min(origin.length, target.length);
  for (let i = 0; i < len; i++) {
    if (origin[i] === target[i]) matching++;
    else break;
  }
  const numDiff = Math.abs(parseInt(origin, 10) - parseInt(target, 10));
  return (8 - matching) * 10000000 + numDiff;
}

function buildMapsSearchUrl(carrierName: string, cep: string): string {
  const cepFormatted =
    cep.length === 8 ? `${cep.slice(0, 5)}-${cep.slice(5)}` : cep;
  const query = encodeURIComponent(
    `${carrierName} próximo ao CEP ${cepFormatted}`,
  );
  return `https://www.google.com/maps/search/${query}`;
}
