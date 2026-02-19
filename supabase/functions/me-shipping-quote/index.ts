// Edge Function: Cotação de frete Melhor Envio
// Usa peso e dimensões (package_*) cadastrados no produto; aceita items com quantity.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'npm:@supabase/supabase-js@2';
console.info('server started');

Deno.serve(async (req) => {
  try {
    console.log('='.repeat(80));
    console.log('📦 ME Shipping Quote iniciado');
    console.log('Timestamp:', new Date().toISOString());
    console.log('='.repeat(80));

    if (req.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), {
        status: 405,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const encryptionKey = Deno.env.get('TOKENS_ENCRYPTION_KEY');
    const env = Deno.env.get('ME_ENV') || 'sandbox';
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!encryptionKey || !supabaseUrl || !supabaseServiceKey) {
      console.error('Missing environment variables');
      return new Response(JSON.stringify({ error: 'Server misconfigured', message: 'Missing required environment variables' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const baseUrl = env === 'production' ? 'https://melhorenvio.com.br' : 'https://sandbox.melhorenvio.com.br';
    const calculateUrl = `${baseUrl}/api/v2/me/shipment/calculate`;
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    const body = await req.json();
    const { product_ids: bodyProductIds, cep_destination, items: bodyItems } = body;

    // Aceitar items (array de { product_id, quantity }) ou product_ids (array de ids, compatibilidade)
    const useItems = Array.isArray(bodyItems) && bodyItems.length > 0;
    const productIds = useItems
      ? [...new Set(bodyItems.map((i: { product_id: string }) => i.product_id))]
      : Array.isArray(bodyProductIds) ? [...new Set(bodyProductIds)] : [];

    console.log('Request body:', { cep_destination, useItems, product_ids_count: productIds.length });

    if (productIds.length === 0 || !cep_destination) {
      return new Response(JSON.stringify({
        error: 'Missing required fields',
        message: 'product_ids (array) or items (array of { product_id, quantity }) and cep_destination are required',
      }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const cepRegex = /^\d{8}$/;
    const cepClean = String(cep_destination).replace(/\D/g, '');
    if (!cepRegex.test(cepClean)) {
      return new Response(JSON.stringify({ error: 'Invalid CEP format', message: 'CEP must be 8 digits' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    console.log('📦 Buscando produtos do banco de dados...');
    const { data: products, error: productsError } = await supabaseAdmin
      .from('products')
      .select('id, name, price, package_width, package_height, package_length, weight, seller_id')
      .in('id', productIds);

    if (productsError) {
      console.error('❌ Erro ao buscar produtos:', productsError);
      return new Response(JSON.stringify({ error: 'Failed to fetch products', message: 'Error querying products from database' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (!products || products.length === 0) {
      return new Response(JSON.stringify({ error: 'Products not found', message: 'No products found for the provided product_ids' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const foundIds = products.map((p) => p.id);
    const missingIds = productIds.filter((id) => !foundIds.includes(id));
    if (missingIds.length > 0) {
      return new Response(JSON.stringify({
        error: 'Some products not found',
        message: `Products not found: ${missingIds.join(', ')}`,
      }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const productsWithMissingData = products.filter(
      (p) => !p.weight || !p.package_width || !p.package_height || !p.package_length
    );
    if (productsWithMissingData.length > 0) {
      const missingDataIds = productsWithMissingData.map((p) => p.id);
      console.error(`Products missing required shipping data: ${missingDataIds.join(', ')}`);
      return new Response(JSON.stringify({
        error: 'Missing shipping data',
        message: `Products missing weight/dimensions: ${missingDataIds.join(', ')}`,
        product_ids: missingDataIds,
      }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const sellerIds = [...new Set(products.map((p) => p.seller_id))];
    if (sellerIds.length === 0 || !sellerIds[0]) {
      return new Response(JSON.stringify({ error: 'Invalid products', message: 'Products must have a valid seller_id' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (sellerIds.length > 1) {
      return new Response(JSON.stringify({ error: 'Multiple sellers', message: 'All products must belong to the same seller' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    const seller_id = sellerIds[0];
    console.log(`✅ ${products.length} produto(s) encontrado(s) do seller: ${seller_id}`);

    type SellerAddress = { id: string; postal_code: string; address_type: string; street_address: string; city: string; state: string };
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
    } else {
      const { data: firstActiveAddress, error: firstAddressError } = await supabaseAdmin
        .from('seller_addresses')
        .select('id, postal_code, address_type, street_address, city, state')
        .eq('seller_id', seller_id)
        .eq('is_active', true)
        .order('created_at', { ascending: true })
        .limit(1)
        .single();
      if (!firstAddressError && firstActiveAddress) sellerAddress = firstActiveAddress;
    }

    if (!sellerAddress || !sellerAddress.postal_code) {
      return new Response(JSON.stringify({
        error: 'Seller address not found',
        message: 'Seller must have at least one active address with postal_code in seller_addresses',
      }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const cepOrigin = sellerAddress.postal_code.replace(/\D/g, '');
    console.log('✅ CEP de origem:', cepOrigin);

    const { data: tokens, error: tokenError } = await supabaseAdmin.rpc('get_decrypted_me_tokens', { p_key: encryptionKey });
    if (tokenError || !tokens || tokens.length === 0 || !tokens[0]?.access_token) {
      return new Response(JSON.stringify({
        error: 'ME tokens not found',
        message: 'Melhor Envio OAuth not configured. Please complete OAuth flow first.',
      }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    const accessToken = tokens[0].access_token;

    // Quantidade por product_id: se veio items, usar; senão 1 por produto
    const quantityByProductId: Record<string, number> = {};
    if (useItems) {
      for (const item of bodyItems as { product_id: string; quantity: number }[]) {
        const id = item.product_id;
        quantityByProductId[id] = (quantityByProductId[id] || 0) + (item.quantity || 1);
      }
    } else {
      for (const id of productIds) quantityByProductId[id] = 1;
    }

    const productsPayload = products.map((product) => {
      const qty = quantityByProductId[product.id] ?? 1;
      const weightInKg = Number(product.weight) / 1000;
      return {
        id: product.id,
        width: Number(product.package_width),
        height: Number(product.package_height),
        length: Number(product.package_length),
        weight: weightInKg,
        insurance_value: 0,
        quantity: qty,
      };
    });

    const payload = {
      from: { postal_code: cepOrigin },
      to: { postal_code: cepClean },
      products: productsPayload,
      options: { receipt: false, own_hand: false },
    };
    console.log('📤 Chamando API do Melhor Envio...');

    const meResponse = await fetch(calculateUrl, {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
    });
    const meData = await meResponse.json();

    if (!meResponse.ok) {
      console.error('❌ Erro na API do Melhor Envio:', meData);
      return new Response(JSON.stringify({
        error: 'ME API error',
        status: meResponse.status,
        message: meData.message || meData.error || 'Unknown error',
        details: meData,
      }), {
        status: meResponse.status,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (!Array.isArray(meData) || meData.length === 0) {
      return new Response(JSON.stringify({ error: 'No shipping options available', message: 'No services found for this route' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const filteredServices = meData;
    const sortedByPrice = [...filteredServices].sort((a, b) => (a.custom_price ?? a.price ?? Infinity) - (b.custom_price ?? b.price ?? Infinity));
    const sortedByTime = [...filteredServices].sort((a, b) => (a.custom_delivery_time ?? a.delivery_time ?? Infinity) - (b.custom_delivery_time ?? b.delivery_time ?? Infinity));
    const cheapest = sortedByPrice[0];
    const fastest = sortedByTime[0];
    const result = {
      cheapest: {
        id: cheapest.id,
        name: cheapest.name,
        company: cheapest.company?.name ?? cheapest.company,
        price: cheapest.custom_price ?? cheapest.price,
        delivery_time: cheapest.custom_delivery_time ?? cheapest.delivery_time,
        service_id: cheapest.id,
      },
      fastest: cheapest.id === fastest.id && sortedByTime.length > 1
        ? {
            id: sortedByTime[1].id,
            name: sortedByTime[1].name,
            company: sortedByTime[1].company?.name ?? sortedByTime[1].company,
            price: sortedByTime[1].custom_price ?? sortedByTime[1].price,
            delivery_time: sortedByTime[1].custom_delivery_time ?? sortedByTime[1].delivery_time,
            service_id: sortedByTime[1].id,
          }
        : {
            id: fastest.id,
            name: fastest.name,
            company: fastest.company?.name ?? fastest.company,
            price: fastest.custom_price ?? fastest.price,
            delivery_time: fastest.custom_delivery_time ?? fastest.delivery_time,
            service_id: fastest.id,
          },
    };

    console.log('✅ Cotação concluída:', result);
    return new Response(JSON.stringify({ success: true, data: result }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('❌ ERRO CRÍTICO:', errorMessage);
    return new Response(JSON.stringify({
      error: 'Critical error in shipping quote function',
      details: errorMessage,
      success: false,
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});
