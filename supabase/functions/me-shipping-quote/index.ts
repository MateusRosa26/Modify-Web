// Setup type definitions for built-in Supabase Runtime APIs
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'npm:@supabase/supabase-js@2';
console.info('server started');

const ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:3000',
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
    console.log('='.repeat(80));
    console.log('📦 ME Shipping Quote iniciado');
    console.log('Timestamp:', new Date().toISOString());
    console.log('='.repeat(80));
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
    // 5. Processar body da requisição
    const body = await req.json();
    const { product_ids, cep_destination } = body;
    console.log('Request body:', {
      cep_destination,
      product_ids_count: product_ids?.length || 0,
      product_ids
    });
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
    console.log('📦 Buscando produtos do banco de dados...');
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

    console.log('products:', products)
    
    if (!products || products.length === 0) {
      return new Response(JSON.stringify({
        error: 'Products not found',
        message: 'No products found for the provided product_ids'
      }), {
        status: 404,
        headers: getCorsHeaders(origin),
      });
    }
    
    // Verificar se todos os produtos foram encontrados
    if (products.length !== product_ids.length) {
      const foundIds = products.map(p => p.id);
      const missingIds = product_ids.filter(id => !foundIds.includes(id));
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
    
    // 10. Montar payload para API do Melhor Envio usando dados do banco
    console.log('📦 Montando payload com dados dos produtos...');
    
    // Converter produtos para formato da API do Melhor Envio
    // Peso está em gramas no banco, precisa converter para kg
    // Dimensões já estão em centímetros no banco (correto)
    const productsPayload = products.map(product => {
      // Converter peso de gramas para kg
      const weightInKg = Number(product.weight) / 1000;
      
      // Arredondar insurance_value para 2 casas decimais (requisito da API)
      const insuranceValue = Number(product.price || 0);
      const insuranceValueRounded = Math.round(insuranceValue * 100) / 100;
      
      return {
        id: product.id,
        width: Number(product.package_width), // em cm
        height: Number(product.package_height), // em cm
        length: Number(product.package_length), // em cm
        weight: weightInKg, // em kg (convertido de gramas)
        insurance_value: 0, // insuranceValueRounded, // em BRL, 2 casas decimais
        quantity: 1 // Quantidade padrão: 1 (pode ser ajustado no futuro)
      };
    });
    
    const payload = {
      from: {
        postal_code: cepOrigin
      },
      to: {
        postal_code: cepClean
      },
      products: productsPayload,
      options: {
        receipt: false,
        own_hand: false
      }
    };
    console.log('📤 Chamando API do Melhor Envio...');
    console.log('Payload:', JSON.stringify(payload, null, 2));
    // 12. Chamar API do Melhor Envio
    const meResponse = await fetch(calculateUrl, {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify(payload)
    });
    const meData = await meResponse.json();
    console.log('Resposta do Melhor Envio:', {
      status: meResponse.status,
      data: meData
    });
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
    // 14. Filtrar serviços (filtro por raio ≤10 km fica para pós-MVP)
    const filteredServices = meData;
    if (filteredServices.length === 0) {
      return new Response(JSON.stringify({
        error: 'No services available in radius',
        message: 'No shipping services found within 10 km of seller address'
      }), {
        status: 404,
        headers: getCorsHeaders(origin),
      });
    }
    // 15. Reduzir a 3 opções: mais barata, mais rápida e melhor custo-benefício
    console.log('🔍 Selecionando 3 opções (mais barata, mais rápida, melhor custo-benefício)...');
    console.log('Serviços filtrados:', filteredServices);
    // Ordenar por preço (custom_price se disponível, senão price)
    const sortedByPrice = [
      ...filteredServices
    ].sort((a, b)=>{
      const priceA = a.custom_price || a.price || Infinity;
      const priceB = b.custom_price || b.price || Infinity;
      return priceA - priceB;
    });
    // Ordenar por prazo (custom_delivery_time se disponível, senão delivery_time)
    const sortedByTime = [
      ...filteredServices
    ].sort((a, b)=>{
      const timeA = a.custom_delivery_time || a.delivery_time || Infinity;
      const timeB = b.custom_delivery_time || b.delivery_time || Infinity;
      return timeA - timeB;
    });
    // Ordenar por custo-benefício: menor (preço * prazo) = melhor
    const sortedByCostBenefit = [...filteredServices].sort((a, b) => {
      const priceA = a.custom_price ?? a.price ?? Infinity;
      const timeA = a.custom_delivery_time ?? a.delivery_time ?? Infinity;
      const priceB = b.custom_price ?? b.price ?? Infinity;
      const timeB = b.custom_delivery_time ?? b.delivery_time ?? Infinity;
      const scoreA = priceA * timeA;
      const scoreB = priceB * timeB;
      return scoreA - scoreB;
    });

    const cheapest = sortedByPrice[0];
    const fastest = cheapest.id === sortedByTime[0].id && sortedByTime.length > 1
      ? sortedByTime[1]
      : sortedByTime[0];
    const chosenIds = new Set([cheapest.id, fastest.id]);
    const bestCostBenefitRaw = sortedByCostBenefit.find((s) => !chosenIds.has(s.id))
      ?? sortedByCostBenefit[0];

    const toOption = (s) => ({
      id: s.id,
      name: s.name,
      company: s.company?.name || s.company,
      price: s.custom_price ?? s.price,
      delivery_time: s.custom_delivery_time ?? s.delivery_time,
      service_id: s.id
    });

    const result = {
      cheapest: toOption(cheapest),
      fastest: toOption(fastest),
      best_cost_benefit: toOption(bestCostBenefitRaw)
    };
    console.log('✅ Cotação concluída:', result);
    return new Response(JSON.stringify({
      success: true,
      data: result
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
