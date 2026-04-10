// Setup type definitions for built-in Supabase Runtime APIs
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'npm:@supabase/supabase-js@2';
console.info('server started');

const ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:3000',
  'http://localhost:8080',
  'https://app.modifybr.com',
  'https://modifybr.com',
  'https://www.modifybr.com',
  'https://www.modifybr.com.br',
];

function isOriginAllowed(origin) {
  if (!origin) return false;
  return ALLOWED_ORIGINS.some((allowed) => origin.includes(allowed));
}

function getCorsHeaders(origin) {
  const headers = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Content-Type': 'application/json',
  };
  if (origin && isOriginAllowed(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

Deno.serve(async (req)=>{
  const origin = req.headers.get('origin');

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: getCorsHeaders(origin) });
  }

  try {
    // 1. Validar método HTTP
    if (req.method !== 'POST') {
      return new Response(JSON.stringify({
        error: 'Method not allowed'
      }), {
        status: 405,
        headers: getCorsHeaders(origin),
      });
    }
    // 2. Obter variáveis de ambiente
    const encryptionKey = Deno.env.get('TOKENS_ENCRYPTION_KEY');
    const env = Deno.env.get('ME_ENV') || 'sandbox';
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!encryptionKey || !supabaseUrl || !supabaseServiceKey) {
      console.error('Missing environment variables');
      return new Response(JSON.stringify({
        error: 'Server misconfigured',
        message: 'Missing required environment variables'
      }), {
        status: 500,
        headers: getCorsHeaders(origin),
      });
    }
    // 3. Determinar endpoint baseado no ambiente
    const baseUrl = env === 'production' ? 'https://melhorenvio.com.br' : 'https://sandbox.melhorenvio.com.br';
    const calculateUrl = `${baseUrl}/api/v2/me/shipment/calculate`;
    // 4. Criar cliente Supabase com SERVICE ROLE
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);
    // 5. Processar body da requisição (alguns clientes enviam { body: { ... } })
    const rawBody = await req.json();
    const body = rawBody && typeof rawBody.body === 'object' ? rawBody.body : rawBody;
    const { product_ids, cep_destination, items: bodyItems } = body || {};
    // 6. Validar campos obrigatórios
    if (!product_ids || !Array.isArray(product_ids) || product_ids.length === 0 || !cep_destination) {
      return new Response(JSON.stringify({
        error: 'Missing required fields',
        message: 'product_ids (array) and cep_destination are required'
      }), {
        status: 400,
        headers: getCorsHeaders(origin),
      });
    }
    // Validar CEP (formato brasileiro: 8 dígitos)
    const cepRegex = /^\d{8}$/;
    const cepClean = cep_destination.replace(/\D/g, '');
    if (!cepRegex.test(cepClean)) {
      return new Response(JSON.stringify({
        error: 'Invalid CEP format',
        message: 'CEP must be 8 digits'
      }), {
        status: 400,
        headers: getCorsHeaders(origin),
      });
    }
    // 7. Buscar produtos do banco de dados
    const { data: products, error: productsError } = await supabaseAdmin
      .from('products')
      .select('id, name, price, package_width, package_height, package_length, weight, seller_id')
      .in('id', product_ids)
    
    if (productsError) {
      console.error('❌ Erro ao buscar produtos:', productsError);
      return new Response(JSON.stringify({
        error: 'Failed to fetch products',
        message: 'Error querying products from database'
      }), {
        status: 500,
        headers: getCorsHeaders(origin),
      });
    }

    if (!products || products.length === 0) {
      return new Response(JSON.stringify({
        error: 'Products not found',
        message: 'No products found for the provided product_ids'
      }), {
        status: 404,
        headers: getCorsHeaders(origin),
      });
    }

    // IDs únicos (product_ids pode ter repetições quando quantity > 1)
    const uniqueProductIds = [...new Set(product_ids)];
    // Verificar se todos os produtos foram encontrados
    if (products.length !== uniqueProductIds.length) {
      const foundIds = products.map(p => p.id);
      const missingIds = uniqueProductIds.filter((id) => !foundIds.includes(id));
      return new Response(JSON.stringify({
        error: 'Some products not found',
        message: `Products not found: ${missingIds.join(', ')}`
      }), {
        status: 404,
        headers: getCorsHeaders(origin),
      });
    }
    
    // Validar que todos os produtos têm os dados obrigatórios de envio
    const productsWithMissingData = products.filter(p => 
      !p.weight || 
      !p.package_width || 
      !p.package_height || 
      !p.package_length
    );
    
    if (productsWithMissingData.length > 0) {
      const missingDataIds = productsWithMissingData.map(p => p.id);
      console.error(`Products missing required shipping data (weight, package_width, package_height, package_length): ${missingDataIds.join(', ')}`)
      return new Response(JSON.stringify({
        error: 'Missing shipping data',
        message: `Products missing required shipping data (weight, package_width, package_height, package_length): ${missingDataIds.join(', ')}`,
        product_ids: missingDataIds
      }), {
        status: 400,
        headers: getCorsHeaders(origin),
      });
    }
    
    // Extrair seller_id dos produtos e validar que todos pertencem ao mesmo seller
    const sellerIds = [...new Set(products.map(p => p.seller_id))];
    if (sellerIds.length === 0 || !sellerIds[0]) {
      console.error('Invalid products: Products must have a valid seller_id')
      return new Response(JSON.stringify({
        error: 'Invalid products',
        message: 'Products must have a valid seller_id'
      }), {
        status: 400,
        headers: getCorsHeaders(origin),
      });
    }
    
    if (sellerIds.length > 1) {
      console.error('❌ Erro: Múltiplos sellers encontrados:', sellerIds);
      return new Response(JSON.stringify({
        error: 'Multiple sellers',
        message: 'All products must belong to the same seller'
      }), {
        status: 400,
        headers: getCorsHeaders(origin),
      });
    }
    
    const seller_id = sellerIds[0];
    console.log(`✅ ${products.length} produto(s) encontrado(s) do seller: ${seller_id}`);

    // 7.1. Buscar transportadoras bloqueadas pelo vendedor
    let blockedCarriers: string[] = [];
    try {
      const { data: sellerPrefs } = await supabaseAdmin
        .from('seller_profiles')
        .select('blocked_carriers')
        .eq('id', seller_id)
        .single();
      if (sellerPrefs?.blocked_carriers && Array.isArray(sellerPrefs.blocked_carriers)) {
        blockedCarriers = sellerPrefs.blocked_carriers;
      }
    } catch (err) {
      console.warn('⚠️ Erro ao buscar blocked_carriers (ignorando):', err);
    }
    if (blockedCarriers.length > 0) {
      console.log('🚫 Transportadoras bloqueadas pelo vendedor:', blockedCarriers);
    }

    // 8. Buscar endereço de origem do seller na tabela seller_addresses
    // Prioriza endereço padrão (is_default = true), senão pega o primeiro ativo
    console.log('📋 Buscando endereço de origem do seller...');
    console.log('Seller ID extraído dos produtos:', seller_id);
    
    // Tipo para o endereço do seller
    type SellerAddress = {
      id: string;
      postal_code: string;
      address_type: string;
      street_address: string;
      city: string;
      state: string;
    };
    
    // Primeiro, tenta buscar o endereço padrão
    let sellerAddress: SellerAddress | null = null;
    const { data: defaultAddress, error: defaultAddressError } = await supabaseAdmin
      .from('seller_addresses')
      .select('id, postal_code, address_type, street_address, city, state')
      .eq('seller_id', seller_id)
      .eq('is_active', true)
      .eq('is_default', true)
      .single();
    
    if (!defaultAddressError && defaultAddress) {
      sellerAddress = defaultAddress;
      console.log('✅ Endereço padrão encontrado:', sellerAddress);
    } else {
      // Se não houver endereço padrão, busca o primeiro ativo
      console.log('⚠️ Endereço padrão não encontrado, buscando primeiro ativo...');
      const { data: firstActiveAddress, error: firstAddressError } = await supabaseAdmin
        .from('seller_addresses')
        .select('id, postal_code, address_type, street_address, city, state')
        .eq('seller_id', seller_id)
        .eq('is_active', true)
        .order('created_at', { ascending: true })
        .limit(1)
        .single();
      
      if (!firstAddressError && firstActiveAddress) {
        sellerAddress = firstActiveAddress;
        console.log('✅ Primeiro endereço ativo encontrado:', sellerAddress);
      }
    }
    
    if (!sellerAddress || !sellerAddress.postal_code) {
      console.error('❌ Nenhum endereço ativo encontrado para o seller:', seller_id);
      return new Response(JSON.stringify({
        error: 'Seller address not found',
        message: 'Seller must have at least one active address registered in seller_addresses with a valid postal_code'
      }), {
        status: 404,
        headers: getCorsHeaders(origin),
      });
    }
    
    const cepOrigin = sellerAddress.postal_code.replace(/\D/g, '');
    console.log('✅ CEP de origem encontrado:', cepOrigin);
    console.log('📍 Endereço completo:', `${sellerAddress.street_address}, ${sellerAddress.city}/${sellerAddress.state}`);
    
    // 9. Buscar token do Melhor Envio
    console.log('🔑 Buscando token do Melhor Envio...');
    const { data: tokens, error: tokenError } = await supabaseAdmin.rpc('get_decrypted_me_tokens', {
      p_key: encryptionKey
    });
    if (tokenError || !tokens || tokens.length === 0 || !tokens[0]?.access_token) {
      console.error('❌ Erro ao buscar tokens:', tokenError);
      return new Response(JSON.stringify({
        error: 'ME tokens not found',
        message: 'Melhor Envio OAuth not configured. Please complete OAuth flow first.'
      }), {
        status: 401,
        headers: getCorsHeaders(origin),
      });
    }
    const accessToken = tokens[0].access_token;
    
    // 10. Montar mapa de quantidade por product_id (chaves normalizadas em string para evitar UUID vs string)
    // Prioridade: body.items (product_id + quantity); fallback: contar ocorrências em product_ids
    const quantityByProductId = new Map<string, number>();
    if (Array.isArray(bodyItems) && bodyItems.length > 0) {
      for (const it of bodyItems) {
        const id = it?.product_id != null ? String(it.product_id) : '';
        const qty = typeof it?.quantity === 'number' && it.quantity >= 1 ? Math.floor(it.quantity) : 1;
        if (id) quantityByProductId.set(id, (quantityByProductId.get(id) ?? 0) + qty);
      }
    }
    if (quantityByProductId.size === 0) {
      for (const id of product_ids) {
        const sid = String(id);
        quantityByProductId.set(sid, (quantityByProductId.get(sid) ?? 0) + 1);
      }
    }

    // 11. Cotação por VOLUMES (doc: parâmetro "volumes"; OpenAPI: heigth, lenght, insurance_value).
    // 1 produto = 1 volume; 2 produtos = 2 volumes. Preço total = soma dos preços por pacote na resposta.
    const volumesPayload: { width: number; heigth: number; lenght: number; weight: number; insurance_value: number }[] = [];
    for (const product of products) {
      const weightInKg = Number(product.weight) / 1000;
      const productIdStr = String(product.id);
      const quantity = Math.max(1, quantityByProductId.get(productIdStr) ?? 1);
      const vol = {
        width: Number(product.package_width),
        heigth: Number(product.package_height),
        lenght: Number(product.package_length),
        weight: weightInKg,
        insurance_value: 0,
      };
      for (let i = 0; i < quantity; i++) volumesPayload.push(vol);
    }

    const headers = {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${accessToken}`,
      'User-Agent': 'Modify (contato@modifybr.com.br)'
    };
    let payload: Record<string, unknown> = {
      from: { postal_code: cepOrigin },
      to: { postal_code: cepClean },
      volumes: volumesPayload,
      options: { receipt: false, own_hand: false }
    };
    let meResponse = await fetch(calculateUrl, { method: 'POST', headers, body: JSON.stringify(payload) });
    let meData = await meResponse.json();
    if (!meResponse.ok && meResponse.status === 400 && (meData?.message?.includes('product') || meData?.error?.includes('product'))) {
      const productsPayload = products.map((p) => {
        const weightInKg = Number(p.weight) / 1000;
        const qty = Math.max(1, quantityByProductId.get(String(p.id)) ?? 1);
        return {
          id: String(p.id),
          width: Number(p.package_width),
          height: Number(p.package_height),
          length: Number(p.package_length),
          weight: weightInKg,
          insurance_value: 0,
          quantity: qty
        };
      });
      payload = {
        from: { postal_code: cepOrigin },
        to: { postal_code: cepClean },
        products: productsPayload,
        volumes: volumesPayload,
        options: { receipt: false, own_hand: false }
      };
      meResponse = await fetch(calculateUrl, { method: 'POST', headers, body: JSON.stringify(payload) });
      meData = await meResponse.json();
    }
    if (!meResponse.ok) {
      console.error('❌ Erro na API do Melhor Envio:', meData);
      return new Response(JSON.stringify({
        error: 'ME API error',
        status: meResponse.status,
        message: meData.message || meData.error || 'Unknown error',
        details: meData
      }), {
        status: meResponse.status,
        headers: getCorsHeaders(origin),
      });
    }
    // 13. Processar resposta e filtrar serviços
    if (!Array.isArray(meData) || meData.length === 0) {
      return new Response(JSON.stringify({
        error: 'No shipping options available',
        message: 'No services found for this route'
      }), {
        status: 404,
        headers: getCorsHeaders(origin),
      });
    }
    // 14. Preço total por serviço = soma dos preços de cada pacote em service.packages[] (doc: "somar price de todos os pacotes")
    const withTotalPrice = meData.map((svc: Record<string, unknown>) => {
      const pkgs = svc.packages as Array<{ custom_price?: string; price?: string }> | undefined;
      let total = 0;
      if (Array.isArray(pkgs) && pkgs.length > 0) {
        total = pkgs.reduce((sum, p) => sum + (parseFloat(String(p?.custom_price ?? p?.price ?? 0)) || 0), 0);
      }
      if (total <= 0) total = parseFloat(String(svc.custom_price ?? svc.price ?? 0)) || 0;
      return { ...svc, _totalPrice: total };
    });
    // 14.0. Log das transportadoras recebidas do ME (debug)
    if (blockedCarriers.length > 0) {
      const companyNames = withTotalPrice.map((svc: Record<string, unknown>) => {
        const c = svc.company as { name?: string } | string | null;
        return typeof c === 'string' ? c : (c as { name?: string })?.name ?? '(vazio)';
      });
      console.log('📦 Transportadoras recebidas do ME:', [...new Set(companyNames)]);
    }
    // 14.1. Filtrar transportadoras bloqueadas pelo vendedor
    // Aliases conhecidos: ME API retorna nomes diferentes do que armazenamos
    // Ex: "JeT Express" (ME) vs "j&t express" (nosso DB)
    const CARRIER_ALIASES: Record<string, string[]> = {
      'j&t express': ['jet express', 'jet'],
    };
    const afterCarrierFilter = withTotalPrice.filter((svc: Record<string, unknown>) => {
      if (blockedCarriers.length === 0) return true;
      const company = svc.company as { name?: string } | string | null;
      const companyName = typeof company === 'string'
        ? company
        : (company as { name?: string })?.name ?? '';
      const normalized = companyName.toLowerCase().trim();
      if (!normalized) {
        console.log(`🚫 Serviço ${svc.name} bloqueado: empresa não identificada`);
        return false;
      }
      const isBlocked = blockedCarriers.some(b => {
        const blockedNorm = b.toLowerCase().trim();
        if (normalized.startsWith(blockedNorm)) return true;
        const aliases = CARRIER_ALIASES[blockedNorm];
        return aliases?.some(alias => normalized.startsWith(alias)) ?? false;
      });
      if (isBlocked) {
        console.log(`🚫 Serviço ${svc.name} (${companyName}) bloqueado pelo vendedor`);
      }
      return !isBlocked;
    });
    // Excluir serviços com preço 0 (ex.: econômico que não aceita o envio multi‑pacote e retorna 0)
    const validServices = afterCarrierFilter.filter((s) => (Number(s._totalPrice) || 0) > 0);
    if (validServices.length === 0) {
      return new Response(JSON.stringify({
        error: 'No services available in radius',
        message: 'No shipping services found within 10 km of seller address'
      }), {
        status: 404,
        headers: getCorsHeaders(origin),
      });
    }
    // 15. Mais barata e mais rápida apenas entre serviços com preço válido
    const sortedByPrice = [...validServices].sort((a, b) => (a._totalPrice as number) - (b._totalPrice as number));
    const sortedByTime = [...validServices].sort((a, b) => (Number(a.custom_delivery_time ?? a.delivery_time) || Infinity) - (Number(b.custom_delivery_time ?? b.delivery_time) || Infinity));
    const cheapest = sortedByPrice[0];
    const fastest = sortedByTime[0];
    const fmt = (n: unknown) => (typeof n === 'number' && !Number.isNaN(n)) ? n.toFixed(2) : String(n ?? '0');
    const result = {
      cheapest: {
        id: cheapest.id,
        name: cheapest.name,
        company: (cheapest.company as { name?: string })?.name ?? cheapest.company,
        price: fmt(cheapest._totalPrice),
        delivery_time: cheapest.custom_delivery_time ?? cheapest.delivery_time,
        service_id: cheapest.id
      },
      fastest: cheapest.id === fastest.id && sortedByTime.length > 1 ? (() => {
        const s = sortedByTime[1];
        return {
          id: s.id,
          name: s.name,
          company: (s.company as { name?: string })?.name ?? s.company,
          price: fmt(s._totalPrice),
          delivery_time: s.custom_delivery_time ?? s.delivery_time,
          service_id: s.id
        };
      })() : {
        id: fastest.id,
        name: fastest.name,
        company: (fastest.company as { name?: string })?.name ?? fastest.company,
        price: fmt(fastest._totalPrice),
        delivery_time: fastest.custom_delivery_time ?? fastest.delivery_time,
        service_id: fastest.id
      }
    };
    return new Response(JSON.stringify({
      success: true,
      data: result,
    }), {
      status: 200,
      headers: getCorsHeaders(origin),
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('❌ ERRO CRÍTICO:', errorMessage);
    console.error('Stack trace:', error);
    return new Response(JSON.stringify({
      error: 'Critical error in shipping quote function',
      details: errorMessage,
      success: false
    }), {
      status: 500,
      headers: getCorsHeaders(origin),
    });
  }
});
