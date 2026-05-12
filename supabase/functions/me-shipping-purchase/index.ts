// Edge Function: Compra de etiqueta de envio do Melhor Envio
// Insere frete no carrinho e realiza checkout apÃ³s pagamento aprovado
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'npm:@supabase/supabase-js@2';
console.info('server started');

// ========================================
// CORS HEADERS
// ========================================
const ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:3000',
  'http://localhost:8080',
  'https://app.modifybr.com',
  'https://modifybr.com',
  'https://www.modifybr.com',
  'https://www.modifybr.com.br'
];

function isOriginAllowed(origin: string | null): boolean {
  if (!origin) return false;
  return ALLOWED_ORIGINS.some((allowed) => origin.includes(allowed));
}

function getCorsHeaders(origin: string | null) {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Content-Type': 'application/json'
  };
  
  if (origin && isOriginAllowed(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  
  return headers;
}


// FunÃ§Ã£o para validar CPF
function isValidCPF(cpf: string): boolean {
  const cleanCPF = cpf.replace(/\D/g, '')
  
  if (cleanCPF.length !== 11) return false
  // Verificar se todos os dÃ­gitos sÃ£o iguais (usando mÃ©todo alternativo para evitar escape octal)
  const firstDigit = cleanCPF[0]
  if (cleanCPF.split('').every(digit => digit === firstDigit)) return false
  
  let sum = 0
  let remainder
  
  // Validar primeiro dÃ­gito verificador
  for (let i = 1; i <= 9; i++) {
    sum += parseInt(cleanCPF.substring(i - 1, i)) * (11 - i)
  }
  remainder = (sum * 10) % 11
  if (remainder === 10 || remainder === 11) remainder = 0
  if (remainder !== parseInt(cleanCPF.substring(9, 10))) return false
  
  // Validar segundo dÃ­gito verificador
  sum = 0
  for (let i = 1; i <= 10; i++) {
    sum += parseInt(cleanCPF.substring(i - 1, i)) * (12 - i)
  }
  remainder = (sum * 10) % 11
  if (remainder === 10 || remainder === 11) remainder = 0
  if (remainder !== parseInt(cleanCPF.substring(10, 11))) return false
  
  return true
}

// FunÃ§Ã£o para validar CNPJ com dÃ­gitos verificadores
function isValidCNPJ(cnpj: string): boolean {
  const cleanCNPJ = cnpj.replace(/\D/g, '')
  
  if (cleanCNPJ.length !== 14) return false
  
  // Verificar se todos os dÃ­gitos sÃ£o iguais
  const firstDigit = cleanCNPJ[0]
  if (cleanCNPJ.split('').every(digit => digit === firstDigit)) return false
  
  // Validar primeiro dÃ­gito verificador
  let length = cleanCNPJ.length - 2
  let numbers = cleanCNPJ.substring(0, length)
  const digits = cleanCNPJ.substring(length)
  let sum = 0
  let pos = length - 7
  
  for (let i = length; i >= 1; i--) {
    sum += parseInt(numbers.charAt(length - i)) * pos--
    if (pos < 2) pos = 9
  }
  
  let result = sum % 11 < 2 ? 0 : 11 - sum % 11
  if (result !== parseInt(digits.charAt(0))) return false
  
  // Validar segundo dÃ­gito verificador
  length = cleanCNPJ.length - 1
  numbers = cleanCNPJ.substring(0, length)
  sum = 0
  pos = length - 7
  
  for (let i = length; i >= 1; i--) {
    sum += parseInt(numbers.charAt(length - i)) * pos--
    if (pos < 2) pos = 9
  }
  
  result = sum % 11 < 2 ? 0 : 11 - sum % 11
  if (result !== parseInt(digits.charAt(1))) return false
  
  return true
}

// FunÃ§Ã£o para verificar se Ã© CNPJ (14 dÃ­gitos) - apenas formato
function isCNPJ(doc: string): boolean {
  const clean = doc.replace(/\D/g, '')
  return clean.length === 14
}

// Parser para endereços legados onde rua+número estão concatenados em street_address.
// IMPORTANTE: ME imprime "NUMERO" como placeholder se receber number vazio — sempre
// preferimos "S/N" como fallback final.
function looksLikeNumber(part: string): boolean {
  return /\d/.test(part)
}

function parseLegacyStreetAddress(raw: string | null | undefined): { street: string; number: string } {
  if (!raw) return { street: '', number: '' }
  const parts = raw.split(',').map(p => p.trim()).filter(Boolean)
  if (parts.length === 0) return { street: '', number: '' }
  if (parts.length === 1) return { street: parts[0], number: '' }
  if (!looksLikeNumber(parts[1])) {
    return { street: parts.join(', '), number: '' }
  }
  return { street: parts[0], number: parts[1] }
}

interface AddressRowMinimal {
  number?: string | null
  street_address?: string | null
}

function resolveAddressNumber(row: AddressRowMinimal): string {
  const direct = (row.number || '').trim()
  if (direct) return direct
  const parsed = parseLegacyStreetAddress(row.street_address)
  if (parsed.number) return parsed.number
  return 'S/N'
}

function resolveStreetAddress(row: AddressRowMinimal): string {
  const direct = (row.number || '').trim()
  if (direct) return (row.street_address || '').trim()
  const parsed = parseLegacyStreetAddress(row.street_address)
  return parsed.street
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin');
  
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: getCorsHeaders(origin)
    });
  }
  
  try {
    console.log('='.repeat(80))
    console.log('ðŸ›’ ME Shipping Purchase iniciado')
    console.log('Timestamp:', new Date().toISOString())
    console.log('='.repeat(80))

    // 1. Validar mÃ©todo HTTP
    if (req.method !== 'POST') {
      return new Response(
        JSON.stringify({ error: 'Method not allowed' }),
        {
          status: 405,
          headers: getCorsHeaders(origin)
        }
      )
    }

    // 2. Obter variÃ¡veis de ambiente
    const encryptionKey = Deno.env.get('TOKENS_ENCRYPTION_KEY')
    const env = Deno.env.get('ME_ENV') || 'sandbox'
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

    if (!encryptionKey || !supabaseUrl || !supabaseServiceKey) {
      console.error('Missing environment variables')
      return new Response(
        JSON.stringify({
          error: 'Server misconfigured',
          message: 'Missing required environment variables'
        }),
        {
          status: 500,
          headers: getCorsHeaders(origin)
        }
      )
    }

    // 3. Determinar endpoint baseado no ambiente
    const baseUrl = env === 'production'
      ? 'https://melhorenvio.com.br'
      : 'https://sandbox.melhorenvio.com.br'
    const cartUrl = `${baseUrl}/api/v2/me/cart`
    const checkoutUrl = `${baseUrl}/api/v2/me/shipment/checkout`

    // 4. Obter token de autenticaÃ§Ã£o do usuÃ¡rio
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(
        JSON.stringify({
          error: 'Unauthorized',
          message: 'Authorization header is required'
        }),
        {
          status: 401,
          headers: getCorsHeaders(origin)
        }
      )
    }

    // 5. Criar cliente Supabase autenticado e admin
    const supabaseUrlEnv = Deno.env.get('SUPABASE_URL') || supabaseUrl
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')
    
    if (!supabaseAnonKey) {
      return new Response(
        JSON.stringify({
          error: 'Server misconfigured',
          message: 'SUPABASE_ANON_KEY is required'
        }),
        {
          status: 500,
          headers: getCorsHeaders(origin)
        }
      )
    }

    const supabaseClient = createClient(supabaseUrlEnv, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    })

    // Verificar usuÃ¡rio autenticado
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser()
    if (authError || !user) {
      return new Response(
        JSON.stringify({
          error: 'Unauthorized',
          message: 'Invalid or expired token'
        }),
        {
          status: 401,
          headers: getCorsHeaders(origin)
        }
      )
    }

    console.log('âœ… UsuÃ¡rio autenticado:', user.id)

    // 6. Criar cliente Supabase com SERVICE ROLE para operaÃ§Ãµes admin
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey)

    // 7. Processar body da requisiÃ§Ã£o
    const body = await req.json()
    const { order_id } = body

    console.log('📥 Request body COMPLETO:', JSON.stringify(body, null, 2))
    console.log('🔍 order_id extraído:', { order_id, tipo: typeof order_id, vazio: !order_id })

    // 8. Validar campo obrigatÃ³rio
    if (!order_id) {
      console.error('❌ ERRO: order_id está vazio/undefined!')
      console.error('Body recebido:', JSON.stringify(body))
      return new Response(
        JSON.stringify({
          error: 'Missing required field',
          message: 'order_id is required',
          debug: {
            body_received: body,
            order_id_value: order_id,
            order_id_type: typeof order_id
          }
        }),
        {
          status: 400,
          headers: getCorsHeaders(origin)
        }
      )
    }

    // 9. Buscar pedido com dados relacionados
    console.log('ðŸ“‹ Buscando pedido e dados relacionados...')
    const { data: order, error: orderError } = await supabaseAdmin
      .from('orders')
      .select(`
        id,
        seller_id,
        user_id,
        status,
        total_amount,
        shipping_cost,
        order_shipments (
          id,
          origin_postal_code,
          destination_address_id,
          me_service_id,
          me_service_name,
          status
        )
      `)
      .eq('id', order_id)
      .single()

    if (orderError || !order) {
      console.error('âŒ Erro ao buscar pedido:', orderError)
      return new Response(
        JSON.stringify({
          error: 'Order not found',
          message: 'Order does not exist',
          details: orderError?.message || 'No order returned'
        }),
        {
          status: 404,
          headers: getCorsHeaders(origin)
        }
      )
    }

    // Verificar se o pedido estÃ¡ pago e permite compra de etiqueta
    // Baseado no enum_orders_status do banco de dados:
    // - PENDING_PAYMENT: nÃ£o permite (nÃ£o pago)
    // - PAYMENT_CONFIRMED: permite (pago confirmado)
    // - IN_PRODUCTION: permite (pago, em produÃ§Ã£o - pode comprar antecipadamente)
    // - READY_TO_SHIP: permite (pago, pronto para envio)
    // - SHIPPED: permite (jÃ¡ enviado - pode precisar de nova etiqueta para reenvio)
    // - DELIVERED: permite (entregue - pode precisar de nova etiqueta para troca/devoluÃ§Ã£o)
    // - COMPLETED: permite (completo - pode precisar de nova etiqueta)
    // - CANCELLED: nÃ£o permite (cancelado)
    // - REFUNDED: nÃ£o permite (reembolsado)
    // - DISPUTED: nÃ£o permite (em disputa)
    const allowedStatuses = [
      'PAYMENT_CONFIRMED', 
      'IN_PRODUCTION',
      'READY_TO_SHIP',
      'SHIPPED',
      'DELIVERED',
      'COMPLETED',
      // VariaÃ§Ãµes em lowercase para compatibilidade
      'payment_confirmed', 
      'in_production',
      'ready_to_ship',
      'shipped',
      'delivered',
      'completed',
      // Status alternativos que podem existir (legacy ou variaÃ§Ãµes)
      'PAID',
      'paid',
      'approved', 
      'payment_approved'
    ]
    const orderStatus = typeof order.status === 'string' ? order.status.toUpperCase() : String(order.status || '')
    const orderStatusLower = typeof order.status === 'string' ? order.status.toLowerCase() : String(order.status || '').toLowerCase()
    if (!allowedStatuses.includes(orderStatus) && !allowedStatuses.includes(orderStatusLower)) {
      return new Response(
        JSON.stringify({
          error: 'Order not paid',
          message: `Order status is ${order.status}. Only paid orders or orders ready to ship can purchase shipping labels. Allowed statuses: PAYMENT_CONFIRMED, IN_PRODUCTION, READY_TO_SHIP, SHIPPED, DELIVERED, COMPLETED.`
        }),
        {
          status: 400,
          headers: getCorsHeaders(origin)
        }
      )
    }

    console.log('âœ… Pedido encontrado:', {
      id: order.id,
      seller_id: order.seller_id,
      user_id: order.user_id,
      status: order.status
    })

    // 10. Buscar seller_profile (necessÃ¡rio para mÃºltiplas operaÃ§Ãµes)
    console.log('ðŸ“‹ Buscando dados do seller...')
    const { data: sellerProfile, error: sellerProfileError } = await supabaseAdmin
      .from('seller_profiles')
      .select('id, cnpj, user_id, inscricao_estadual_municipal, brand_name')
      .eq('id', order.seller_id)
      .single()

    if (sellerProfileError || !sellerProfile || !sellerProfile.user_id) {
      console.error('âŒ Erro ao buscar seller profile:', sellerProfileError)
      return new Response(
        JSON.stringify({
          error: 'Seller profile not found',
          message: 'Seller profile does not exist or is incomplete'
        }),
        {
          status: 404,
          headers: getCorsHeaders(origin)
        }
      )
    }

    console.log('âœ… Seller profile encontrado:', {
      id: sellerProfile.id,
      user_id: sellerProfile.user_id
    })

    // 11. Buscar order_shipments ou criar se nÃ£o existir
    let shipment = order.order_shipments?.[0] || null
    let service_id: string = ''
    let originPostalCode: string = ''
    let destinationAddressId: string = ''

    if (shipment && shipment.me_service_id && shipment.destination_address_id) {
      // Usar dados do order_shipments existente
      service_id = shipment.me_service_id
      destinationAddressId = shipment.destination_address_id

      // Priorizar endereço ATUAL do vendedor no nosso site
      const { data: sellerAddr } = await supabaseAdmin
        .from('seller_addresses')
        .select('postal_code')
        .eq('seller_id', sellerProfile.id)
        .eq('is_default', true)
        .eq('is_active', true)
        .maybeSingle()

      if (sellerAddr?.postal_code) {
        originPostalCode = sellerAddr.postal_code.replace(/\D/g, '')
      } else {
        // Fallback: endereço pessoal do vendedor
        const { data: userAddr } = await supabaseAdmin
          .from('addresses')
          .select('postal_code')
          .eq('user_id', sellerProfile.user_id)
          .eq('is_default', true)
          .eq('is_active', true)
          .maybeSingle()

        originPostalCode = userAddr?.postal_code
          ? userAddr.postal_code.replace(/\D/g, '')
          : (shipment.origin_postal_code || '')
      }

      console.log('✅ Usando dados do order_shipments com CEP atualizado do vendedor:', {
        service_id,
        origin_postal_code: originPostalCode,
        destination_address_id: destinationAddressId
      })
    } else {
      // Buscar order_shipments mais recente ou criar lÃ³gica para buscar dados
      const { data: existingShipments } = await supabaseAdmin
        .from('order_shipments')
        .select('*')
        .eq('order_id', order_id)
        .order('created_at', { ascending: false })
        .limit(1)

      if (existingShipments && existingShipments.length > 0) {
        shipment = existingShipments[0]
        service_id = shipment.me_service_id || ''
        originPostalCode = (shipment.origin_postal_code || '').replace(/\D/g, '')
        destinationAddressId = shipment.destination_address_id || ''
      }

      // Se ainda nÃ£o tiver service_id, retornar erro
      if (!service_id) {
        return new Response(
          JSON.stringify({
            error: 'Service ID not found',
            message: 'Order does not have a shipping service selected. Please create a shipping quote first.'
          }),
          {
            status: 400,
            headers: getCorsHeaders(origin)
          }
        )
      }

      // Se nÃ£o tiver CEP de origem, buscar do endereÃ§o do seller cadastrado no site
      if (!originPostalCode) {
        // 1ª prioridade: seller_addresses (endereço comercial do vendedor no nosso site)
        const { data: sellerAddr } = await supabaseAdmin
          .from('seller_addresses')
          .select('postal_code')
          .eq('seller_id', sellerProfile.id)
          .eq('is_default', true)
          .eq('is_active', true)
          .maybeSingle()

        if (sellerAddr?.postal_code) {
          originPostalCode = sellerAddr.postal_code.replace(/\D/g, '')
          console.log('✅ Usando CEP do seller_addresses:', originPostalCode)
        } else {
          // 2ª prioridade: endereço pessoal do usuário vendedor
          const { data: sellerAddress } = await supabaseAdmin
            .from('addresses')
            .select('postal_code')
            .eq('user_id', sellerProfile.user_id)
            .eq('is_default', true)
            .eq('is_active', true)
            .single()

          if (!sellerAddress || !sellerAddress.postal_code) {
            return new Response(
              JSON.stringify({
                error: 'Seller postal code not found',
                message: 'Seller does not have a default address with postal code registered'
              }),
              {
                status: 404,
                headers: getCorsHeaders(origin)
              }
            )
          }
          originPostalCode = sellerAddress.postal_code.replace(/\D/g, '')
          console.log('✅ Usando CEP do addresses do vendedor:', originPostalCode)
        }
      }

      if (!destinationAddressId) {
        // Buscar endereÃ§o padrÃ£o do cliente
        const { data: customerAddress } = await supabaseAdmin
          .from('addresses')
          .select('id')
          .eq('user_id', order.user_id)
          .eq('is_default', true)
          .eq('is_active', true)
          .single()

        if (!customerAddress) {
          return new Response(
            JSON.stringify({
              error: 'Customer address not found',
              message: 'Customer does not have a default address registered'
            }),
            {
              status: 404,
              headers: getCorsHeaders(origin)
            }
          )
        }
        destinationAddressId = customerAddress.id
      }
    }

    // 12. Validar CEP de origem e buscar endereÃ§o completo do seller para montar payload
    console.log('ðŸ“‹ Validando CEP de origem e buscando endereÃ§o do seller...')
    
    originPostalCode = originPostalCode.replace(/\D/g, '')
    
    // Validar formato do CEP de origem (regex serÃ¡ reutilizado mais abaixo)
    const cepRegex = /^\d{8}$/
    console.log('âœ… CEP de origem:', originPostalCode)
    if (!cepRegex.test(originPostalCode)) {
      return new Response(
        JSON.stringify({
          error: 'Invalid origin CEP format',
          message: 'CEP de origem deve ter 8 dÃ­gitos'
        }),
        {
          status: 400,
          headers: getCorsHeaders(origin)
        }
      )
    }

    // Usar apenas o CEP de origem (originPostalCode jÃ¡ declarado)
    const cepOrigin = originPostalCode
    console.log('âœ… CEP de origem validado:', cepOrigin)

    // 12.1. Buscar endereÃ§o completo do seller (necessÃ¡rio para preencher from.address e from.city)
    console.log('ðŸ“‹ Buscando endereÃ§o completo do seller...')
    let sellerOriginAddress: {
      street_address: string
      address_line_2?: string | null
      number?: string | null
      neighborhood?: string | null
      city: string
      state: string
      postal_code?: string
    } | null = null
    
    // Primeiro tentar buscar de seller_addresses (tabela especÃ­fica para sellers)
    const { data: sellerAddressData } = await supabaseAdmin
      .from('seller_addresses')
      .select('street_address, address_line_2, number, neighborhood, city, state, postal_code')
      .eq('seller_id', order.seller_id)
      .eq('is_default', true)
      .eq('is_active', true)
      .maybeSingle()

    if (sellerAddressData) {
      sellerOriginAddress = sellerAddressData
      console.log('âœ… EndereÃ§o do seller encontrado em seller_addresses')
    } else {
      // Fallback: buscar de addresses usando user_id do seller
      const { data: sellerUserAddress } = await supabaseAdmin
        .from('addresses')
        .select('street_address, address_line_2, number, neighborhood, city, state, postal_code')
        .eq('user_id', sellerProfile.user_id)
        .eq('is_default', true)
        .eq('is_active', true)
        .maybeSingle()

      if (sellerUserAddress) {
        sellerOriginAddress = sellerUserAddress
        console.log('âœ… EndereÃ§o do seller encontrado em addresses')
      }
    }

    // Validar se o endereÃ§o estÃ¡ completo
    const hasStreet = sellerOriginAddress?.street_address && sellerOriginAddress.street_address.trim().length > 0
    const hasCity = sellerOriginAddress?.city && sellerOriginAddress.city.trim().length > 0

    if (!sellerOriginAddress || !hasStreet || !hasCity) {
      return new Response(
        JSON.stringify({
          error: 'Seller address incomplete',
          message: 'Seller must have a complete address registered (street_address and city are required)',
          details: {
            seller_id: order.seller_id,
            has_address: !!sellerOriginAddress,
            has_street: hasStreet,
            has_city: hasCity
          }
        }),
        {
          status: 404,
          headers: getCorsHeaders(origin)
        }
      )
    }

    // TypeScript: garantir que sellerOriginAddress nÃ£o Ã© null apÃ³s verificaÃ§Ã£o
    const sellerAddress = sellerOriginAddress as {
      street_address: string
      address_line_2?: string | null
      number?: string | null
      neighborhood?: string | null
      city: string
      state: string
      postal_code?: string
    }

    console.log('âœ… EndereÃ§o do seller encontrado:', {
      street: sellerAddress.street_address,
      city: sellerAddress.city,
      state: sellerAddress.state
    })

    // 13. Buscar endereÃ§o de destino (cliente)
    console.log('ðŸ“‹ Buscando endereÃ§o de destino do cliente...')
    let toAddress = null
    let toAddressError = null

    // Primeiro, tentar buscar o endereÃ§o especificado no shipment
    if (destinationAddressId) {
      const { data, error } = await supabaseAdmin
        .from('addresses')
        .select('*')
        .eq('id', destinationAddressId)
        .eq('user_id', order.user_id)
        .single()

      if (!error && data) {
        toAddress = data
        console.log('âœ… EndereÃ§o do shipment encontrado e validado')
      } else {
        // Verificar se o endereÃ§o existe mas pertence a outro usuÃ¡rio
        const { data: addressExists } = await supabaseAdmin
          .from('addresses')
          .select('id, user_id')
          .eq('id', destinationAddressId)
          .single()

        if (addressExists) {
          console.warn('âš ï¸ EndereÃ§o do shipment pertence a outro usuÃ¡rio. Buscando endereÃ§o padrÃ£o do cliente...')
        }
      }
    }

    // Se nÃ£o encontrou o endereÃ§o do shipment ou ele nÃ£o pertence ao cliente,
    // buscar endereÃ§o padrÃ£o do cliente
    if (!toAddress) {
      const { data: customerAddress, error: customerAddressError } = await supabaseAdmin
        .from('addresses')
        .select('*')
        .eq('user_id', order.user_id)
        .eq('is_default', true)
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (customerAddress) {
        toAddress = customerAddress
        console.log('âœ… Usando endereÃ§o padrÃ£o do cliente')
      } else {
        // Se nÃ£o tem endereÃ§o padrÃ£o, buscar qualquer endereÃ§o ativo do cliente
        const { data: anyAddress } = await supabaseAdmin
          .from('addresses')
          .select('*')
          .eq('user_id', order.user_id)
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle()

        if (anyAddress) {
          toAddress = anyAddress
          console.log('âœ… Usando endereÃ§o ativo do cliente')
        } else {
          toAddressError = customerAddressError || { message: 'No address found for customer' }
        }
      }
    }

    if (toAddressError || !toAddress) {
      console.error('âŒ Erro ao buscar endereÃ§o de destino:', toAddressError)
      return new Response(
        JSON.stringify({
          error: 'Destination address not found',
          message: 'Customer does not have any registered address. Please register an address before purchasing shipping label.',
          details: {
            order_user_id: order.user_id,
            shipment_destination_address_id: destinationAddressId,
            suggestion: 'The destination address in order_shipments does not belong to the order customer, and the customer has no registered addresses.'
          }
        }),
        {
          status: 404,
          headers: getCorsHeaders(origin)
        }
      )
    }

    // TypeScript: garantir que toAddress nÃ£o Ã© null apÃ³s verificaÃ§Ã£o
    const destinationAddress = toAddress as {
      id: string
      user_id: string
      street_address: string | null
      address_line_2: string | null
      number: string | null
      neighborhood: string | null
      city: string
      state: string
      postal_code: string
      country: string | null
      recipient_name: string | null
      [key: string]: any
    }

    console.log('âœ… EndereÃ§o de destino encontrado:', {
      id: destinationAddress.id,
      cep: destinationAddress.postal_code,
      city: destinationAddress.city
    })

    // 14. Buscar dados do cliente (CPF, telefone, email)
    console.log('ðŸ“‹ Buscando dados do cliente...')
    const { data: customerData, error: customerDataError } = await supabaseAdmin
      .from('users')
      .select('cpf, phone, email, first_name, last_name')
      .eq('id', order.user_id)
      .single()

    if (customerDataError || !customerData) {
      console.error('âŒ Erro ao buscar dados do cliente:', customerDataError)
      return new Response(
        JSON.stringify({
          error: 'Customer data not found',
          message: 'Dados do cliente nÃ£o encontrados'
        }),
        {
          status: 404,
          headers: getCorsHeaders(origin)
        }
      )
    }

    // Validar CEP destino (reutilizando regex jÃ¡ declarado)
    const cepDestino = destinationAddress.postal_code?.replace(/\D/g, '') || ''
    if (!cepRegex.test(cepDestino)) {
      return new Response(
        JSON.stringify({
          error: 'Invalid destination CEP format',
          message: 'CEP do endereÃ§o de destino deve ter 8 dÃ­gitos'
        }),
        {
          status: 400,
          headers: getCorsHeaders(origin)
        }
      )
    }

    // Validar CPF do cliente (obrigatÃ³rio e deve ser vÃ¡lido)
    const cpfDestinoRaw = (customerData.cpf || '').replace(/\D/g, '')
    if (!cpfDestinoRaw || cpfDestinoRaw.length !== 11) {
      return new Response(
        JSON.stringify({
          error: 'Invalid customer CPF',
          message: 'CPF do cliente Ã© obrigatÃ³rio e deve ter 11 dÃ­gitos. Por favor, complete o cadastro.'
        }),
        {
          status: 400,
          headers: getCorsHeaders(origin)
        }
      )
    }
    
    if (!isValidCPF(cpfDestinoRaw)) {
      return new Response(
        JSON.stringify({
          error: 'Invalid customer CPF',
          message: 'CPF do cliente nÃ£o Ã© vÃ¡lido. Por favor, verifique o cadastro.'
        }),
        {
          status: 400,
          headers: getCorsHeaders(origin)
        }
      )
    }

    const cpfDestino = cpfDestinoRaw

    // Validar e formatar telefone do cliente (obrigatÃ³rio)
    const phoneDestino = (customerData.phone || '').replace(/\D/g, '')
    if (!phoneDestino || phoneDestino.length < 10) {
      return new Response(
        JSON.stringify({
          error: 'Invalid customer phone',
          message: 'Telefone do cliente Ã© obrigatÃ³rio e deve ter pelo menos 10 dÃ­gitos. Por favor, complete o cadastro.'
        }),
        {
          status: 400,
          headers: getCorsHeaders(origin)
        }
      )
    }

    // 15. Buscar dados do usuÃ¡rio do seller (phone, email, cpf)
    console.log('ðŸ“‹ Buscando dados do usuÃ¡rio do seller...')
    let sellerPhone = ''
    let sellerEmail = ''
    let sellerCPF = ''
    let sellerCNPJ = ''

    if (sellerProfile) {
      const cnpj = (sellerProfile.cnpj || '').replace(/\D/g, '')
      
      // Validar CNPJ com dÃ­gitos verificadores antes de usar
      if (cnpj && isValidCNPJ(cnpj)) {
        sellerCNPJ = cnpj
      } else if (cnpj && isCNPJ(cnpj)) {
        // CNPJ tem formato correto mas pode ter dÃ­gitos verificadores invÃ¡lidos
        console.warn('âš ï¸ CNPJ do seller tem formato correto mas dÃ­gitos verificadores invÃ¡lidos:', cnpj)
        // NÃ£o usar CNPJ invÃ¡lido
      }
      
      if (sellerProfile.user_id) {
        const { data: userData } = await supabaseAdmin
          .from('users')
          .select('phone, email, cpf')
          .eq('id', sellerProfile.user_id)
          .single()
        
        if (userData) {
          sellerPhone = userData.phone || ''
          sellerEmail = userData.email || ''
          
          // CPF vem da tabela users
          const cpf = (userData.cpf || '').replace(/\D/g, '')
          if (cpf && isValidCPF(cpf)) {
            sellerCPF = cpf
          }
        }
      }
    }

    // Validar se seller tem CPF vÃ¡lido (obrigatÃ³rio para API do Melhor Envio)
    if (!sellerCPF) {
      // Se nÃ£o tem CPF mas tem CNPJ, ainda precisa de CPF no campo document
      // Pode ser CPF do responsÃ¡vel ou usar um CPF genÃ©rico para testes
      // Em produÃ§Ã£o, o seller deve ter CPF cadastrado
      return new Response(
        JSON.stringify({
          error: 'Seller CPF missing',
          message: 'Seller must have a valid CPF registered. CNPJ alone is not sufficient for the from.document field.'
        }),
        {
          status: 400,
          headers: getCorsHeaders(origin)
        }
      )
    }

    console.log('âœ… Dados do seller:', {
      phone: sellerPhone ? '***' : 'nÃ£o encontrado',
      email: sellerEmail ? '***' : 'nÃ£o encontrado',
      hasCPF: !!sellerCPF,
      hasCNPJ: !!sellerCNPJ
    })

    // 16. Buscar token do Melhor Envio
    console.log('ðŸ”‘ Buscando token do Melhor Envio...')
    const { data: tokens, error: tokenError } = await supabaseAdmin
      .rpc('get_decrypted_me_tokens', {
        p_key: encryptionKey
      })

    if (tokenError || !tokens || tokens.length === 0 || !tokens[0]?.access_token) {
      console.error('âŒ Erro ao buscar tokens:', tokenError)
      return new Response(
        JSON.stringify({
          error: 'ME tokens not found',
          message: 'Melhor Envio OAuth not configured. Please complete OAuth flow first.'
        }),
        {
          status: 401,
          headers: getCorsHeaders(origin)
        }
      )
    }

    const accessToken = tokens[0].access_token

    // 17. Buscar itens do pedido com informaÃ§Ãµes dos produtos
    console.log('ðŸ“¦ Buscando itens do pedido...')
    const { data: orderItems, error: itemsError } = await supabaseAdmin
      .from('order_items')
      .select(`
        id, 
        product_id, 
        quantity, 
        unit_price, 
        total_price,
        product:products(
          id,
          name,
          price,
          package_width,
          package_height,
          package_length,
          weight
        )
      `)
      .eq('order_id', order_id)

    if (itemsError) {
      console.error('âš ï¸ Erro ao buscar itens do pedido:', itemsError)
      // NÃ£o falhar, usar preset padrÃ£o
    }

    const items = orderItems || []
    console.log(`âœ… ${items.length} item(ns) encontrado(s) no pedido`)
    let packageData = {
      width: 30,
      height: 20,
      length: 20,
      weight: 1.0
    }

    // Se houver itens, calcular dimensÃµes (similar ao me-shipping-quote)
    if (items.length > 0) {
      let totalWeight = 0
      let maxWidth = 0
      let maxHeight = 0
      let maxLength = 0

      for (const item of items) {
        const product = item.product || {}
        const width = product.package_width || 10
        const height = product.package_height || 10
        const length = product.package_length || 10
        
        // Peso no banco está sempre em gramas — converter para kg (consistente com me-shipping-quote)
        const rawWeight = product.weight || 100
        const weightInKg = (rawWeight / 1000) * (item.quantity || 1)

        totalWeight += weightInKg
        maxWidth = Math.max(maxWidth, width)
        maxHeight = Math.max(maxHeight, height)
        maxLength = Math.max(maxLength, length)

        console.log(`Item ${item.id}: peso=${rawWeight}g → ${weightInKg} kg`)
      }

      // Validar e normalizar peso: Melhor Envio exige entre 0.01 e 1000 kg
      let finalWeight = totalWeight || 0.01
      
      // Arredondar para 2 casas decimais para evitar problemas de precisÃ£o
      finalWeight = Math.round(finalWeight * 100) / 100
      
      if (finalWeight < 0.01) {
        console.warn(`âš ï¸ Peso calculado (${finalWeight} kg) menor que mÃ­nimo (0.01 kg). Usando 0.01 kg.`)
        finalWeight = 0.01
      } else if (finalWeight > 1000) {
        console.warn(`âš ï¸ Peso calculado (${finalWeight} kg) maior que mÃ¡ximo (1000 kg). Usando 1000 kg.`)
        finalWeight = 1000
      }
      
      console.log(`ðŸ“Š Peso final calculado: ${finalWeight} kg (total bruto: ${totalWeight} kg)`)

      packageData = {
        width: maxWidth || 30,
        height: maxHeight || 20,
        length: maxLength || 20,
        weight: finalWeight
      }
    } else {
      // Se nÃ£o houver itens, garantir peso mÃ­nimo
      if (packageData.weight < 0.01) {
        packageData.weight = 0.01
      }
    }

    console.log('ðŸ“¦ Dados do pacote:', packageData)

    // Calcular valor total do seguro (soma dos valores dos produtos)
    const totalInsuranceValue = items.length > 0
      ? items.reduce((sum: number, item: any) => {
          const product = item.product || {}
          const unitaryValue = item.unit_price || product.price || 0
          return sum + (unitaryValue * (item.quantity || 1))
        }, 0)
      : (order.total_amount || 0)

    // Validar e preparar CNPJ do seller antes de montar payload
    // Prioridade: sellerCNPJ (jÃ¡ validado acima) > sellerProfile.cnpj
    const sellerProfileCNPJ = sellerProfile?.cnpj ? sellerProfile.cnpj.replace(/\D/g, '') : null
    const finalSellerCNPJ = sellerCNPJ && isValidCNPJ(sellerCNPJ) 
      ? sellerCNPJ 
      : (sellerProfileCNPJ && isValidCNPJ(sellerProfileCNPJ))
        ? sellerProfileCNPJ
        : null

    // Validar e preparar country_id do destinatÃ¡rio
    const finalCountryId = (destinationAddress.country && /^[A-Z]{2}$/.test(destinationAddress.country.toUpperCase())) 
      ? destinationAddress.country.toUpperCase() 
      : 'BR'

    // Garantir que peso esteja no range vÃ¡lido (0.01 - 1000 kg) antes de montar payload
    const volumeWeight = Math.max(0.01, Math.min(1000, packageData.weight))
    
    console.log('ðŸ” ValidaÃ§Ãµes antes de montar payload:', {
      sellerCNPJ_original: sellerCNPJ ? '***' : null,
      sellerCNPJ_valid: !!finalSellerCNPJ,
      sellerProfile_cnpj: sellerProfileCNPJ ? '***' : null,
      toAddress_country_original: destinationAddress.country || 'nÃ£o informado',
      toAddress_country_final: finalCountryId,
      package_weight_original: packageData.weight,
      package_weight_final: volumeWeight
    })

    // 18. Montar payload para inserir no carrinho (conforme documentaÃ§Ã£o ME)
    // Docs: https://docs.melhorenvio.com.br/reference/inserir-fretes-no-carrinho
    const cartPayload = {
      service: service_id,
      from: {
        name: sellerProfile.brand_name || 'Modify Marketplace',
        phone: (sellerPhone || '').replace(/\D/g, '') || '11999999999', // ObrigatÃ³rio - apenas nÃºmeros
        email: sellerEmail || 'contato@modifybr.com.br', // Obrigatório
        document: sellerCPF || '', // CPF (obrigatÃ³rio para pessoa fÃ­sica)
        // SÃ³ enviar company_document se CNPJ for vÃ¡lido (com dÃ­gitos verificadores)
        // Se nÃ£o for vÃ¡lido, enviar null (pessoa fÃ­sica)
        company_document: finalSellerCNPJ,
        state_register: sellerProfile?.inscricao_estadual_municipal || null, // InscriÃ§Ã£o Estadual (opcional)
        economic_activity_code: null, // CNAE (obrigatÃ³rio para LATAM, opcional para outros)
        address: resolveStreetAddress(sellerAddress) || sellerAddress.street_address || '', // ObrigatÃ³rio - endereÃ§o completo do seller
        complement: sellerAddress.address_line_2 || '', // Opcional
        number: resolveAddressNumber(sellerAddress), // Opcional - nÃºmero do endereÃ§o (se houver separado)
        district: sellerAddress.neighborhood || '', // Opcional - bairro (se houver separado)
        city: sellerAddress.city || '', // ObrigatÃ³rio - cidade do seller
        state_abbr: sellerAddress.state || '', // ObrigatÃ³rio - estado do seller (ex: "SP", "RJ")
        postal_code: cepOrigin
      },
      to: {
        name: destinationAddress.recipient_name || `${customerData.first_name || ''} ${customerData.last_name || ''}`.trim() || 'DestinatÃ¡rio',
        phone: phoneDestino, // Telefone do cliente (validado acima, apenas nÃºmeros)
        email: customerData.email || 'cliente@modifybr.com.br', // Email do cliente
        document: cpfDestino, // CPF do usuÃ¡rio (validado acima, apenas nÃºmeros)
        company_document: null, // EndereÃ§os de usuÃ¡rios geralmente nÃ£o tÃªm CNPJ
        state_register: null,
        address: resolveStreetAddress(destinationAddress) || destinationAddress.street_address || '',
        complement: destinationAddress.address_line_2 || '',
        number: resolveAddressNumber(destinationAddress),
        district: destinationAddress.neighborhood || '',
        city: destinationAddress.city || '',
        state_abbr: destinationAddress.state || '', // ObrigatÃ³rio: usar state_abbr (ex: "SP", "RJ")
        // country_id deve ser cÃ³digo ISO de 2 letras (ex: "BR")
        // Garantir que seja sempre "BR" para envios nacionais
        country_id: finalCountryId,
        postal_code: cepDestino
      },
      // Products: apenas name, quantity, unitary_value (sem dimensÃµes/peso)
      products: items.length > 0
        ? items.map((item: any) => {
            const product = item.product || {}
            const unitaryValue = item.unit_price || product.price || 0
            return {
              name: product.name || `Produto ${item.id}` || 'Produto', // ObrigatÃ³rio
              quantity: String(item.quantity || 1), // ObrigatÃ³rio (string)
              unitary_value: String(unitaryValue) // ObrigatÃ³rio (string)
            }
          })
        : [{
            name: 'Pedido', // ObrigatÃ³rio
            quantity: '1', // ObrigatÃ³rio (string)
            unitary_value: String(order.total_amount || 0) // ObrigatÃ³rio (string)
          }],
      // Volumes: array separado com dimensÃµes e peso (obrigatÃ³rio)
      volumes: [{
        height: packageData.height,
        width: packageData.width,
        length: packageData.length,
        weight: volumeWeight // JÃ¡ validado acima (0.01 - 1000 kg)
      }],
      options: {
        platform: 'Modify Marketplace', // Opcional: nome da plataforma
        reminder: `Pedido #${order_id}`, // Opcional: anotaÃ§Ã£o para impressÃ£o
        insurance_value: totalInsuranceValue, // Valor total do seguro (soma dos produtos)
        receipt: false, // Aviso de recebimento
        own_hand: false, // MÃ£o prÃ³pria
        reverse: false, // LogÃ­stica reversa
        // Invoice: obrigatÃ³rio para envios comerciais (chave NF)
        // Se nÃ£o for comercial, nÃ£o enviar ou enviar null
        // TODO: Adicionar campo invoice_key na tabela orders quando necessÃ¡rio
        invoice: null, // null = envio não comercial (declaração de conteúdo)
        non_commercial: true // habilita geração da DACE (Declaração de Conteúdo) pelo ME
      }
    }

    console.log('ðŸ“¤ Inserindo no carrinho do Melhor Envio...')
    console.log('Payload:', JSON.stringify(cartPayload, null, 2))

    // 19. Inserir no carrinho
    const cartResponse = await fetch(cartUrl, {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify(cartPayload)
    })

    const cartRawText = await cartResponse.text()
    let cartData: any
    try {
      cartData = JSON.parse(cartRawText)
    } catch {
      console.error('❌ Resposta não-JSON do carrinho ME:', cartRawText.substring(0, 500))
      return new Response(
        JSON.stringify({
          error: 'ME cart invalid response',
          message: 'Melhor Envio retornou resposta inválida (não-JSON)',
          details: cartRawText.substring(0, 300),
          status: cartResponse.status
        }),
        { status: 502, headers: getCorsHeaders(origin) }
      )
    }

    console.log('Resposta do carrinho:', {
      status: cartResponse.status,
      data: cartData
    })

    if (!cartResponse.ok) {
      console.error('âŒ Erro ao inserir no carrinho:', cartData)
      
      // Verificar se Ã© erro de saldo insuficiente
      // Garantir que errorMessage seja sempre uma string
      const errorMessage = typeof cartData.message === 'string' 
        ? cartData.message 
        : typeof cartData.error === 'string'
          ? cartData.error
          : typeof cartData === 'string'
            ? cartData
            : JSON.stringify(cartData)
      
      const errorMessageLower = errorMessage.toLowerCase()
      const isInsufficientBalance = errorMessageLower.includes('saldo') || 
                                    errorMessageLower.includes('balance') ||
                                    errorMessageLower.includes('insufficient')

      if (isInsufficientBalance) {
        console.error('âš ï¸ Saldo insuficiente no Melhor Envio')
        // Logar erro para admin (MVP: apenas logar, sem notificaÃ§Ã£o automÃ¡tica)
        // TODO: Implementar notificaÃ§Ã£o para admin em pÃ³s-MVP
      }

      return new Response(
        JSON.stringify({
          error: 'ME cart error',
          status: cartResponse.status,
          message: cartData.message || cartData.error || 'Unknown error',
          details: cartData
        }),
        {
          status: cartResponse.status,
          headers: getCorsHeaders(origin)
        }
      )
    }

    // Extrair IDs do carrinho
    const cartIds = Array.isArray(cartData) ? cartData : [cartData]
    const shipmentIds = cartIds.map((item: any) => item.id).filter(Boolean)

    if (shipmentIds.length === 0) {
      return new Response(
        JSON.stringify({
          error: 'No shipment IDs returned',
          message: 'Cart insertion succeeded but no shipment IDs were returned'
        }),
        {
          status: 500,
          headers: getCorsHeaders(origin)
        }
      )
    }

    console.log('âœ… Itens inseridos no carrinho:', shipmentIds)

    // 20. Realizar checkout (comprar etiqueta)
    console.log('ðŸ’³ Realizando checkout...')
    const checkoutPayload = {
      orders: shipmentIds
    }

    const checkoutResponse = await fetch(checkoutUrl, {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify(checkoutPayload)
    })

    const checkoutRawText = await checkoutResponse.text()
    let checkoutData: any
    try {
      checkoutData = JSON.parse(checkoutRawText)
    } catch {
      console.error('❌ Resposta não-JSON do checkout ME:', checkoutRawText.substring(0, 500))
      return new Response(
        JSON.stringify({
          error: 'ME checkout invalid response',
          message: 'Melhor Envio retornou resposta inválida no checkout (não-JSON)',
          details: checkoutRawText.substring(0, 300),
          status: checkoutResponse.status
        }),
        { status: 502, headers: getCorsHeaders(origin) }
      )
    }

    console.log('Resposta do checkout:', {
      status: checkoutResponse.status,
      data: checkoutData
    })

    if (!checkoutResponse.ok) {
      console.error('âŒ Erro no checkout:', checkoutData)
      
      // Verificar se Ã© erro de saldo insuficiente
      // Garantir que errorMessage seja sempre uma string
      const errorMessage = typeof checkoutData.message === 'string' 
        ? checkoutData.message 
        : typeof checkoutData.error === 'string'
          ? checkoutData.error
          : typeof checkoutData === 'string'
            ? checkoutData
            : JSON.stringify(checkoutData)
      
      const errorMessageLower = errorMessage.toLowerCase()
      const isInsufficientBalance = errorMessageLower.includes('saldo') || 
                                    errorMessageLower.includes('balance') ||
                                    errorMessageLower.includes('insufficient')

      if (isInsufficientBalance) {
        console.error('âš ï¸ Saldo insuficiente no Melhor Envio')
        // Logar erro para admin (MVP: apenas logar, sem notificaÃ§Ã£o automÃ¡tica)
        // TODO: Implementar notificaÃ§Ã£o para admin em pÃ³s-MVP
      }

      return new Response(
        JSON.stringify({
          error: 'ME checkout error',
          status: checkoutResponse.status,
          message: checkoutData.message || checkoutData.error || 'Unknown error',
          details: checkoutData
        }),
        {
          status: checkoutResponse.status,
          headers: getCorsHeaders(origin)
        }
      )
    }

    // Extrair dados do checkout
    const purchaseData = Array.isArray(checkoutData) ? checkoutData[0] : checkoutData
    const meOrderId = purchaseData.id || purchaseData.order_id || shipmentIds[0]
    const labelId = purchaseData.protocol || purchaseData.label_id || purchaseData.id

    console.log('✅ Checkout realizado com sucesso:', {
      me_order_id: meOrderId,
      me_label_id: labelId
    })

    // 20.5. Gerar etiqueta e capturar URL de impressão
    // Fluxo correto ME: /generate (gera a etiqueta) → /print (retorna URL de impressão)
    // O ME auto-gera durante o checkout, então /generate pode retornar "já gerado" — tudo bem.
    // A URL de impressão SEMPRE vem do /print separado.
    let meLabelUrl: string | null = null
    const meAuthHeaders = {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${accessToken}`,
      'User-Agent': 'Modify/1.0 (contato@modifybr.com.br)'
    }

    // Debug capture: guarda respostas cruas para diagnóstico se algo der errado
    const debugCapture: Record<string, unknown> = {
      captured_at: new Date().toISOString(),
      me_order_id: meOrderId,
      checkout_raw: checkoutRawText?.substring(0, 2000) ?? null,
      checkout_parsed_keys: checkoutData && typeof checkoutData === 'object'
        ? Object.keys(checkoutData)
        : null,
      purchase_data_keys: purchaseData && typeof purchaseData === 'object'
        ? Object.keys(purchaseData)
        : null,
      label_id_resolved: labelId ?? null,
    }

    // Passo A: /generate (garante que a etiqueta está gerada)
    try {
      const genResp = await fetch(`${baseUrl}/api/v2/me/shipment/generate`, {
        method: 'POST',
        headers: meAuthHeaders,
        body: JSON.stringify({ orders: [meOrderId] })
      })
      const genText = await genResp.text()
      console.log('🏷️ /generate status:', genResp.status, genText.substring(0, 300))
      debugCapture.generate_status = genResp.status
      debugCapture.generate_raw = genText.substring(0, 1500)
    } catch (e) {
      console.warn('⚠️ /generate erro (não crítico):', String(e))
      debugCapture.generate_error = String(e)
    }

    // Passo B: /print → retorna {"url": "https://...imprimir/[code]"}
    // mode "public" = URL acessível no iframe sem login no ME
    let printRawText: string | null = null
    try {
      const printResp = await fetch(`${baseUrl}/api/v2/me/shipment/print`, {
        method: 'POST',
        headers: meAuthHeaders,
        body: JSON.stringify({ orders: [meOrderId], mode: 'public' })
      })
      printRawText = await printResp.text()
      let printData: Record<string, unknown> | null = null
      try { printData = JSON.parse(printRawText) } catch { printData = null }
      console.log('🖨️ /print status:', printResp.status, JSON.stringify(printData).substring(0, 300))

      debugCapture.print_status = printResp.status
      debugCapture.print_raw = printRawText.substring(0, 2000)
      debugCapture.print_parsed_type = Array.isArray(printData) ? 'array' : typeof printData
      debugCapture.print_parsed_keys = printData && typeof printData === 'object' && !Array.isArray(printData)
        ? Object.keys(printData)
        : null

      const printUrl = printData?.url
      debugCapture.print_url_raw = printUrl
      debugCapture.print_url_type = typeof printUrl

      // Validação defensiva: só aceitar URLs http(s) válidas. Rejeita strings que parecem
      // timestamp, IDs, ou qualquer outro lixo. Evita corromper me_label_url (bug visto em 2026-04-17).
      const isValidHttpUrl = typeof printUrl === 'string'
        && (printUrl.startsWith('http://') || printUrl.startsWith('https://'))

      if (isValidHttpUrl) {
        meLabelUrl = printUrl as string
        console.log('✅ URL de impressão capturada no /print:', printUrl)
      } else if (typeof printUrl === 'string') {
        console.error('🚨 /print retornou url NÃO-HTTP:', printUrl, '— descartando. Debug salvo.')
        debugCapture.print_url_rejected_reason = 'not_http_url'
      } else {
        console.warn('⚠️ /print não retornou url. Será capturada no /label depois.')
      }
    } catch (e) {
      console.error('⚠️ /print erro (não crítico):', String(e))
      debugCapture.print_error = String(e)
    }

    // Só persiste debug se houve alguma anomalia (poupa espaço em DB)
    const hasAnomaly = !meLabelUrl
      || !labelId
      || debugCapture.print_url_rejected_reason !== undefined
      || debugCapture.print_error !== undefined

    // 21. Persistir dados em order_shipments
    console.log('ðŸ’¾ Salvando dados do envio...')
    
    // Verificar se order_shipments existe, se nÃ£o, criar registro
    const { data: existingShipment, error: shipmentCheckError } = await supabaseAdmin
      .from('order_shipments')
      .select('id')
      .eq('order_id', order_id)
      .maybeSingle()

    let shipmentData
    if (existingShipment) {
      // Atualizar registro existente
      const updatePayload: Record<string, unknown> = {
        me_service_id: service_id,
        me_order_id: meOrderId.toString(),
        me_label_id: labelId?.toString() || null,
        me_label_url: meLabelUrl,
        status: 'PURCHASED',
        updated_at: new Date().toISOString()
      }
      if (hasAnomaly) updatePayload.me_debug_data = debugCapture

      const { data, error } = await supabaseAdmin
        .from('order_shipments')
        .update(updatePayload)
        .eq('id', existingShipment.id)
        .select()
        .single()

      if (error) {
        console.error('âŒ Erro ao atualizar order_shipments:', error)
        return new Response(
          JSON.stringify({
            error: 'Database error',
            message: 'Failed to update order_shipments',
            details: error.message
          }),
          {
            status: 500,
            headers: getCorsHeaders(origin)
          }
        )
      }

      shipmentData = data
    } else {
      // Criar novo registro
      const insertPayload: Record<string, unknown> = {
        order_id: order_id,
        me_service_id: service_id,
        me_order_id: meOrderId.toString(),
        me_label_id: labelId?.toString() || null,
        me_label_url: meLabelUrl,
        status: 'PURCHASED'
      }
      if (hasAnomaly) insertPayload.me_debug_data = debugCapture

      const { data, error } = await supabaseAdmin
        .from('order_shipments')
        .insert(insertPayload)
        .select()
        .single()

      if (error) {
        console.error('âŒ Erro ao criar order_shipments:', error)
        // Se a tabela nÃ£o existir, apenas logar (serÃ¡ criada na migration)
        console.warn('âš ï¸ Tabela order_shipments pode nÃ£o existir ainda. Criar migration se necessÃ¡rio.')
      } else {
        shipmentData = data
      }
    }

    // 22. Atualizar status do pedido para READY_TO_SHIP
    console.log('ðŸ“ Atualizando status do pedido...')
    const { error: orderUpdateError } = await supabaseAdmin
      .from('orders')
      .update({
        status: 'READY_TO_SHIP',
        shipping_cost: order.shipping_cost || 0,
        updated_at: new Date().toISOString()
      })
      .eq('id', order_id)

    if (orderUpdateError) {
      console.error('âš ï¸ Erro ao atualizar status do pedido:', orderUpdateError)
      // NÃ£o falhar a requisiÃ§Ã£o, apenas logar
    }

    console.log('='.repeat(80))
    console.log('âœ… COMPRA DE ETIQUETA CONCLUÃDA COM SUCESSO')
    console.log('='.repeat(80))
    console.log('Timestamp:', new Date().toISOString())
    console.log('='.repeat(80))

    return new Response(
      JSON.stringify({
        success: true,
        data: {
          me_order_id: meOrderId,
          me_label_id: labelId,
          shipment_ids: shipmentIds,
          order_id: order_id,
          status: 'PURCHASED'
        }
      }),
      {
        status: 200,
        headers: getCorsHeaders(origin)
      }
    )

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error)
    console.error('âŒ ERRO CRÃTICO:', errorMessage)
    console.error('Stack trace:', error)

    return new Response(
      JSON.stringify({
        error: 'Critical error in shipping purchase function',
        details: errorMessage,
        success: false
      }),
      {
        status: 500,
        headers: getCorsHeaders(origin)
      }
    )
  }
})

