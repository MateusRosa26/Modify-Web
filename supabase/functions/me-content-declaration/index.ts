// Edge Function: Declaração de Conteúdo (v4)
// v3: Geração de PDF própria com pdf-lib usando dados do Supabase.
//     Não existe endpoint na API do Melhor Envio para a declaração —
//     o site deles gera o HTML client-side, igual à NuvemShop e outros.
//     Salva em Etiquetas-ME/orders/{orderId}/dace.pdf e retorna URL pública.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'npm:@supabase/supabase-js@2';
import { PDFDocument, rgb, StandardFonts } from 'npm:pdf-lib';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function fmtDoc(v: string | null | undefined): string {
  if (!v) return '';
  const d = v.replace(/\D/g, '');
  if (d.length === 11) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  if (d.length === 14) return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
  return v;
}
function fmtCep(v: string | null | undefined): string {
  if (!v) return '';
  const d = v.replace(/\D/g, '');
  return d.length === 8 ? d.replace(/(\d{5})(\d{3})/, '$1-$2') : v;
}
function fmtMoney(v: number): string {
  const s = Number(v).toFixed(2);
  const [i, c] = s.split('.');
  return 'R$ ' + i.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + c;
}

async function lookupCep(cep: string): Promise<{ city: string; state: string }> {
  const clean = (cep || '').replace(/\D/g, '');
  if (clean.length !== 8) return { city: '', state: '' };
  try {
    const r = await fetch(`https://viacep.com.br/ws/${clean}/json/`, { signal: AbortSignal.timeout(3000) });
    if (!r.ok) return { city: '', state: '' };
    const j = await r.json() as Record<string, string>;
    return { city: j.localidade || '', state: j.uf || '' };
  } catch { return { city: '', state: '' }; }
}

interface DeclData {
  orderNumber: string;
  senderName: string; senderCpfCnpj: string; senderAddress: string;
  senderCity: string; senderState: string; senderCep: string;
  recipientName: string; recipientAddress: string;
  recipientCity: string; recipientState: string; recipientCep: string;
  items: Array<{ name: string; quantity: number; unitPrice: number }>;
  weightKg: number; totalAmount: number;
}

async function generateDeclarationPDF(d: DeclData): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]);
  const fB = await doc.embedFont(StandardFonts.HelveticaBold);
  const fR = await doc.embedFont(StandardFonts.Helvetica);

  const PW = 595, ML = 28, CW = PW - 2 * ML;
  const K = rgb(0, 0, 0), LG = rgb(0.88, 0.88, 0.88), W = rgb(1, 1, 1);

  // safe string: replace chars that may break WinAnsi encoding in pdf-lib
  const S = (s: unknown) => String(s ?? '').replace(/[\u2013\u2014]/g, '-').replace(/[\u201c\u201d]/g, '"').replace(/\u2019/g, "'");

  const dt = (txt: unknown, x: number, y: number, sz: number, font = fR, col = K) => {
    try { page.drawText(S(txt), { x, y, size: sz, font, color: col }); } catch { /* skip unencodable */ }
  };
  const hline = (x1: number, y1: number, x2: number, y2: number) =>
    page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: 0.5, color: K });
  const box = (x: number, y: number, w: number, h: number, fill = W) =>
    page.drawRectangle({ x, y: y - h, width: w, height: h, borderColor: K, borderWidth: 0.5, color: fill });

  const secHeader = (title: string, y: number, h = 14): number => {
    box(ML, y, CW, h, LG);
    const tw = fB.widthOfTextAtSize(S(title), 8);
    dt(title, ML + (CW - tw) / 2, y - 10.5, 8, fB);
    return y - h;
  };

  const wrap = (text: string, maxW: number, sz: number, font = fR): string[] => {
    const words = S(text).split(' ');
    const lines: string[] = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (font.widthOfTextAtSize(test, sz) > maxW && cur) { lines.push(cur); cur = w; }
      else cur = test;
    }
    if (cur) lines.push(cur);
    return lines;
  };

  let y = 812;

  // === TITULO ===
  const title = 'DECLARACAO DE CONTEUDO E TERMO DE RESPONSABILIDADE';
  dt(title, ML + (CW - fB.widthOfTextAtSize(title, 11)) / 2, y, 11, fB);
  y -= 22;

  // === REMETENTE (3 linhas com borda) ===
  const RH = 18, SP = ML + CW * 0.55;
  // Linha 1
  box(ML, y, CW, RH);
  hline(SP, y, SP, y - RH);
  dt('Remetente: ' + d.senderName, ML + 3, y - 13, 7.5);
  dt('CPF/CNPJ: ' + fmtDoc(d.senderCpfCnpj), SP + 3, y - 13, 7.5);
  y -= RH;
  // Linha 2
  box(ML, y, CW, RH);
  hline(SP, y, SP, y - RH);
  dt('Endereco: ' + d.senderAddress, ML + 3, y - 13, 7.5);
  dt('Cidade: ' + d.senderCity, SP + 3, y - 13, 7.5);
  y -= RH;
  // Linha 3
  box(ML, y, CW, RH);
  hline(SP, y, SP, y - RH);
  dt('CEP: ' + fmtCep(d.senderCep), ML + 3, y - 13, 7.5);
  dt('UF: ' + d.senderState, SP + 3, y - 13, 7.5);
  y -= RH;

  // === DESTINATARIO ===
  y = secHeader('DESTINATARIO', y);
  // Linha 1: Nome
  box(ML, y, CW, RH);
  dt('Nome: ' + d.recipientName, ML + 3, y - 13, 7.5);
  y -= RH;
  // Linha 2: Endereço
  box(ML, y, CW, RH);
  dt('Endereco: ' + d.recipientAddress, ML + 3, y - 13, 7.5);
  y -= RH;
  // Linha 3: CEP | Cidade | UF
  const D3a = ML + CW * 0.28, D3b = ML + CW * 0.72;
  box(ML, y, CW, RH);
  hline(D3a, y, D3a, y - RH);
  hline(D3b, y, D3b, y - RH);
  dt('CEP: ' + fmtCep(d.recipientCep), ML + 3, y - 13, 7.5);
  dt('Cidade: ' + d.recipientCity, D3a + 3, y - 13, 7.5);
  dt('UF: ' + d.recipientState, D3b + 3, y - 13, 7.5);
  y -= RH;

  // === DESCRICAO DE CONTEUDO ===
  y = secHeader('DESCRICAO DE CONTEUDO', y);
  const C1 = ML + CW * 0.12, C2 = ML + CW * 0.82;
  const CH = 16;
  box(ML, y, CW, CH, LG);
  hline(C1, y, C1, y - CH); hline(C2, y, C2, y - CH);
  dt('Quantidade', ML + (C1 - ML - fB.widthOfTextAtSize('Quantidade', 7.5)) / 2, y - 11, 7.5, fB);
  dt('Descricao', C1 + (C2 - C1 - fB.widthOfTextAtSize('Descricao', 7.5)) / 2, y - 11, 7.5, fB);
  dt('Valor (R$)', C2 + (ML + CW - C2 - fB.widthOfTextAtSize('Valor (R$)', 7.5)) / 2, y - 11, 7.5, fB);
  y -= CH;
  const DR = 15;
  for (let i = 0; i < 8; i++) {
    box(ML, y, CW, DR);
    hline(C1, y, C1, y - DR); hline(C2, y, C2, y - DR);
    if (i < d.items.length) {
      const it = d.items[i];
      const qt = String(it.quantity);
      dt(qt, ML + (C1 - ML - fR.widthOfTextAtSize(qt, 7.5)) / 2, y - 11, 7.5);
      dt(it.name.length > 52 ? it.name.slice(0, 51) + '.' : it.name, C1 + 3, y - 11, 7.5);
      const val = fmtMoney(it.quantity * it.unitPrice);
      dt(val, C2 + (ML + CW - C2 - fR.widthOfTextAtSize(val, 7.5)) / 2, y - 11, 7.5);
    }
    y -= DR;
  }

  // === DAS RESPONSABILIDADES ===
  y = secHeader('DAS RESPONSABILIDADES', y);
  const respTxt = 'Constitui crime contra a ordem tributaria, suprimir ou reduzir tributos, ou contribuicao social ou qualquer acessorio; quando omitir informacao ou prestar declaracao falsa as autoridades fazendarias, deixar de fornecer, quando obrigatorio, nota fiscal ou documento equivalente, relativo a venda de mercadoria ou prestacao de servicos, efetivamente realizada, ou fornece-la em desacordo com a legislacao. Pena - reclusao de 2 (dois) a 5 (cinco) anos, e multa.';
  const respLines = wrap(respTxt, CW - 6, 7);
  const respH = respLines.length * 10 + 7;
  box(ML, y, CW, respH);
  let ty = y - 9;
  for (const l of respLines) { dt(l, ML + 3, ty, 7); ty -= 10; }
  y -= respH;

  // === DAS CONSIDERACOES ===
  y = secHeader('DAS CONSIDERACOES (LEI COMPLEMENTAR No 87/96 ART. 4o)', y);
  const consTxt = 'E considerado contribuinte do ICMS qualquer pessoa, fisica ou juridica, que realize, com habitualidade ou em volume que caracterize intuito comercial, operacoes de circulacao de mercadoria ou prestacoes de servicos de transporte interestadual e intermunicipal e de comunicacao, ainda que as operacoes e as prestacoes se iniciem no exterior.';
  const consLines = wrap(consTxt, CW - 6, 7);
  const consH = consLines.length * 10 + 7;
  box(ML, y, CW, consH);
  ty = y - 9;
  for (const l of consLines) { dt(l, ML + 3, ty, 7); ty -= 10; }
  y -= consH;

  // === DECLARACAO ===
  y = secHeader('DECLARACAO', y);
  const declTxt = 'DECLARO PARA OS DEVIDOS FINS DE DIREITO NAO SER PESSOA JURIDICA OU PESSOA FISICA QUE REALIZA COM FREQUENCIA OU HABITUALIDADE, OU EM VOLUME QUE CARACTERIZE INTUITO COMERCIAL, OPERACOES DE CIRCULACAO DE MERCADORIA. AINDA QUE ESTAS TENHAM SE INICIADO NO EXTERIOR E QUE O CONTEUDO DECLARADO NAO E COMPOSTO POR DROGAS, JOIAS, CARGA PERIGOSA, CORRESPONDENCIAS, DINHEIRO EM ESPECIE, MATERIAIS PERECIVEIS, OU QUE CONFIGURE CRIME PREVISTO PELO CODIGO PENAL, CRIME AMBIENTAL PREVISTO NA LEI 9.605 DE 12/02/1998, BEM COMO, A LEI 7.679 DE 23/11/1998. E NAO ESTANDO SUJEITO A TRIBUTACAO, DECLARO SER O UNICO RESPONSAVEL POR EVENTUAIS PENALIDADES OU DANOS DECORRENTES DE INFORMACOES INVERIDICAS AQUI PRESTADAS, ISENTANDO DE QUALQUER RESPONSABILIDADE A TRANSPORTADORA.';
  const declLines = wrap(declTxt, CW - 8, 7);
  const declH = declLines.length * 10 + 8;
  box(ML, y, CW, declH, LG);
  ty = y - 9;
  for (const l of declLines) { dt(l, ML + 4, ty, 7); ty -= 10; }
  y -= declH;

  // === LOCAL / DATA / ASSINATURA ===
  y -= 10;
  const months = ['janeiro','fevereiro','marco','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
  const now = new Date();
  dt(`LOCAL    ${d.senderCity || '_____________'} ,  ${now.getDate()}  DE  ${months[now.getMonth()]}  DE  ${now.getFullYear()}`, ML, y, 8);
  y -= 26;
  hline(ML, y, ML + CW * 0.45, y);
  y -= 6;
  dt('ASSINATURA DO DECLARANTE/REMETENTE', ML, y - 8, 7, fB);
  y -= 22;

  // === RODAPE ===
  const footerTxt = 'SENDO O DECLARANTE E/OU REMETENTE O UNICO RESPONSAVEL PELAS INFORMACOES AQUI PRESTADAS';
  box(ML, y, CW, 16, LG);
  dt(footerTxt, ML + (CW - fB.widthOfTextAtSize(footerTxt, 7.5)) / 2, y - 11.5, 7.5, fB);

  return doc.save();
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY');

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // ── Auth JWT na função (verify_jwt=false no gateway) ──────────
    const authHeader = req.headers.get('Authorization');
    if (!anonKey) {
      return new Response(JSON.stringify({ success: false, error: 'config_error' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 });
    }
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ success: false, error: 'unauthorized', message: 'É necessário estar logado.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 });
    }
    const supabaseAuth = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
    const { data: { user }, error: authError } = await supabaseAuth.auth.getUser();
    if (authError || !user?.id) {
      return new Response(JSON.stringify({ success: false, error: 'unauthorized', message: 'Sessão inválida ou expirada.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 });
    }

    const { order_id } = await req.json();
    if (!order_id) {
      return new Response(JSON.stringify({ success: false, message: 'order_id é obrigatório' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 });
    }

    // ── Autorização: comprador ou vendedor ────────────────────────
    const { data: orderRow, error: orderErr } = await supabase
      .from('orders').select('user_id, seller_id').eq('id', order_id).single();

    if (orderErr || !orderRow) {
      return new Response(JSON.stringify({ success: false, error: 'not_found', message: 'Pedido não encontrado.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 404 });
    }

    const isBuyer = orderRow.user_id === user.id;
    let isSeller = false;
    if (orderRow.seller_id) {
      const { data: sp } = await supabase.from('seller_profiles').select('user_id').eq('id', orderRow.seller_id).single();
      isSeller = sp?.user_id === user.id;
    }
    if (!isBuyer && !isSeller) {
      return new Response(JSON.stringify({ success: false, error: 'forbidden', message: 'Sem permissão para acessar este pedido.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 403 });
    }

    // ── Cache: dace.pdf já existe no Storage? ─────────────────────
    const dacePath = `orders/${order_id}/dace.pdf`;
    const { data: cached } = await supabase.storage.from('Etiquetas-ME').list(`orders/${order_id}`, { search: 'dace.pdf' });
    if (cached && cached.length > 0) {
      const { data: { publicUrl } } = supabase.storage.from('Etiquetas-ME').getPublicUrl(dacePath);
      console.log('[DACE v4] Cache hit:', publicUrl);
      return Response.json({ success: true, data: { storage_url: publicUrl, source: 'storage_cache' } }, { headers: corsHeaders });
    }

    // ── Buscar dados do pedido ────────────────────────────────────
    const { data: order, error: oErr } = await supabase
      .from('orders')
      .select(`
        order_number, total_amount,
        order_shipments ( weight_kg, destination_address_id ),
        seller:seller_profiles ( brand_name, razao_social, cpf, cnpj, endereco_completo, cep )
      `)
      .eq('id', order_id)
      .single();

    if (oErr || !order) {
      console.error('[DACE v4] Erro ao buscar pedido:', oErr);
      return new Response(JSON.stringify({ success: false, error: 'db_error', message: 'Erro ao buscar dados do pedido.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 });
    }

    // ── Buscar itens ──────────────────────────────────────────────
    const { data: items } = await supabase
      .from('order_items')
      .select('quantity, unit_price, product:products(name)')
      .eq('order_id', order_id);

    // ── Buscar endereço de destino ────────────────────────────────
    const shipment = Array.isArray(order.order_shipments) ? order.order_shipments[0] : order.order_shipments;
    const destAddrId = shipment?.destination_address_id;
    let destAddr: {
      recipient_name: string;
      street_address: string;
      number: string | null;
      address_line_2: string | null;
      neighborhood: string | null;
      city: string;
      state: string;
      postal_code: string;
    } | null = null;
    if (destAddrId) {
      const { data: addr } = await supabase
        .from('addresses')
        .select('recipient_name, street_address, number, address_line_2, neighborhood, city, state, postal_code')
        .eq('id', destAddrId)
        .single();
      destAddr = addr;
    }

    // ── Montar dados da declaração ────────────────────────────────
    const seller = Array.isArray(order.seller) ? order.seller[0] : order.seller;
    const senderName = seller?.razao_social || seller?.brand_name || 'Modify Marketplace';
    const senderCpfCnpj = seller?.cnpj || seller?.cpf || '';
    const senderAddress = seller?.endereco_completo || '';
    const senderCep = seller?.cep || '';

    // Lookup cidade/estado do remetente via ViaCEP
    const senderLocation = await lookupCep(senderCep);

    const streetWithNumber = destAddr?.number
      ? `${destAddr.street_address}, ${destAddr.number}`
      : destAddr?.street_address;
    const recipientAddr = [streetWithNumber, destAddr?.address_line_2, destAddr?.neighborhood]
      .filter(Boolean)
      .join(', ');

    const declarationItems = (items || []).map(item => ({
      name: (Array.isArray(item.product) ? item.product[0]?.name : (item.product as { name?: string })?.name) || 'Produto',
      quantity: item.quantity,
      unitPrice: Number(item.unit_price),
    }));

    const declData: DeclData = {
      orderNumber: order.order_number,
      senderName,
      senderCpfCnpj,
      senderAddress,
      senderCity: senderLocation.city,
      senderState: senderLocation.state,
      senderCep,
      recipientName: destAddr?.recipient_name || '',
      recipientAddress: recipientAddr || '',
      recipientCity: destAddr?.city || '',
      recipientState: destAddr?.state || '',
      recipientCep: destAddr?.postal_code || '',
      items: declarationItems.length > 0 ? declarationItems : [{ name: 'Produto', quantity: 1, unitPrice: Number(order.total_amount) }],
      weightKg: Number(shipment?.weight_kg || 0),
      totalAmount: Number(order.total_amount),
    };

    console.log('[DACE v4] Gerando PDF para pedido:', order.order_number, '| Itens:', declarationItems.length, '| Cidade remetente:', senderLocation.city);

    // ── Gerar PDF ─────────────────────────────────────────────────
    const pdfBytes = await generateDeclarationPDF(declData);

    // ── Upload para Storage ───────────────────────────────────────
    const { error: uploadErr } = await supabase.storage
      .from('Etiquetas-ME')
      .upload(dacePath, pdfBytes, { contentType: 'application/pdf', upsert: true });

    if (uploadErr) {
      console.error('[DACE v4] Erro no upload:', uploadErr.message);
      // Fallback: retornar base64
      const base64 = btoa(String.fromCharCode(...pdfBytes));
      return Response.json({
        success: true,
        data: { pdf_base64: base64, mime_type: 'application/pdf', source: 'base64_fallback' }
      }, { headers: corsHeaders });
    }

    const { data: { publicUrl } } = supabase.storage.from('Etiquetas-ME').getPublicUrl(dacePath);
    console.log('[DACE v4] PDF gerado e salvo:', publicUrl);

    return Response.json({
      success: true,
      data: { storage_url: publicUrl, source: 'generated_pdf' }
    }, { headers: corsHeaders });

  } catch (err) {
    console.error('[DACE v4] Erro inesperado:', err);
    return new Response(
      JSON.stringify({ success: false, error: 'internal_error', message: String(err) }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});
