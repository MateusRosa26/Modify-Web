import { wrapEmailLayout, buildCtaButton } from '@utils/email/layout';
import { escapeHtml, sanitizeUrl } from '@utils/email/escape-html';
import type { EmailTemplate } from '@utils/email/layout';

export interface BuyerSegmentCouponData {
  nome_cliente: string;
  nome_marca: string;
  codigo_cupom: string;
  desconto_texto: string;       // ex: "15% de desconto" ou "Frete grátis"
  condicoes_texto: string;      // ex: "Válido até 01/05/2026. Compra mínima: R$ 100"
  mensagem_tipo: 'reengajamento' | 'boas_vindas' | 'fidelidade' | 'geral';
  loja_url: string;
}

// ─── Copy por segmento (CRO-otimizado) ──────────────────────────────

interface SegmentCopy {
  /** Subject line — desconto fica aqui para open rate */
  subject: (marca: string, desconto: string) => string;
  /** Preheader — complementa o subject, nunca repete */
  preheader: (marca: string, desconto: string) => string;
  /** Saudação (h1 do email, pós-nome) */
  titulo: (marca: string) => string;
  /** Corpo emocional — 2-3 frases que justificam o cupom */
  corpo: string;
  /** CTA — verbo de ação específico ao contexto */
  cta: string;
  /** P.S. — urgência + reforço (parte mais lida do email) */
  ps: string;
}

const COPY: Record<string, SegmentCopy> = {
  reengajamento: {
    subject: (marca, desconto) => `${desconto} esperando por você na ${marca}`,
    preheader: (_marca, _desconto) => 'Seu cupom exclusivo tem prazo — não deixe escapar',
    titulo: (marca) => `Sentimos sua falta na ${marca}`,
    corpo: 'Faz um tempo desde a sua última visita e a loja preparou novidades. Para te dar um motivo a mais para voltar, separamos um desconto exclusivo — só seu:',
    cta: 'Quero aproveitar',
    ps: 'Esse cupom foi criado especialmente para você e tem prazo limitado.',
  },
  boas_vindas: {
    subject: (marca, desconto) => `Um presente da ${marca}: ${desconto}`,
    preheader: (_marca, _desconto) => 'Obrigada pela primeira compra — aqui vai um mimo exclusivo',
    titulo: (marca) => `Obrigada por comprar na ${marca}`,
    corpo: 'Sua primeira compra significa muito para nós! Como agradecimento, a loja preparou um presente exclusivo para a sua próxima visita:',
    cta: 'Usar meu presente',
    ps: 'Aproveite — esse cupom é pessoal e exclusivo para quem acabou de chegar.',
  },
  fidelidade: {
    subject: (marca, desconto) => `Exclusivo para você: ${desconto} na ${marca}`,
    preheader: (_marca, _desconto) => 'Clientes fiéis merecem mimos especiais',
    titulo: (marca) => `Você é especial para a ${marca}`,
    corpo: 'Clientes como você fazem a diferença. Como agradecimento pela sua fidelidade, separamos um mimo exclusivo — é a nossa forma de dizer obrigada:',
    cta: 'Aproveitar meu mimo',
    ps: 'Poucos clientes recebem esse tipo de oferta. Aproveite enquanto é válido!',
  },
  geral: {
    subject: (marca, desconto) => `${desconto} na ${marca} — só para você`,
    preheader: (_marca, _desconto) => 'Cupom exclusivo e pessoal — aproveite antes que expire',
    titulo: (marca) => `A ${marca} tem uma oferta para você`,
    corpo: 'Preparamos uma oferta especial e exclusiva. Aproveite para garantir aquela peça que você estava de olho:',
    cta: 'Ver novidades',
    ps: 'Lembre-se: esse cupom é pessoal e de uso único.',
  },
};

// ─── Helpers ─────────────────────────────────────────────────────────

/** Extrai "Válido até DD/MM/AAAA" das condições e calcula dias restantes */
function extractUrgencyDays(condicoes: string): number | null {
  if (!condicoes) return null;
  const match = condicoes.match(/Válido até (\d{2})\/(\d{2})\/(\d{4})/);
  if (!match) return null;
  const [, day, month, year] = match;
  const expiry = new Date(Number(year), Number(month) - 1, Number(day));
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const diff = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  return diff > 0 ? diff : null;
}

// ─── Template principal ──────────────────────────────────────────────

export function buyerSegmentCouponTemplate(data: BuyerSegmentCouponData): EmailTemplate {
  const { nome_cliente, nome_marca, codigo_cupom, desconto_texto, condicoes_texto, mensagem_tipo, loja_url } = data;

  const copy = COPY[mensagem_tipo] || COPY.geral;
  const url = sanitizeUrl(loja_url);
  const safeName = escapeHtml(nome_cliente);
  const safeMarca = escapeHtml(nome_marca);
  const safeCodigo = escapeHtml(codigo_cupom);
  const safeDesconto = escapeHtml(desconto_texto);
  const safeCondicoes = escapeHtml(condicoes_texto);

  // Urgência: dias restantes
  const daysLeft = extractUrgencyDays(condicoes_texto);
  const urgencyBadge = daysLeft !== null
    ? `<p style="font-size:11px;color:#b45309;font-weight:600;margin:8px 0 0;letter-spacing:0.3px;">Expira em ${daysLeft} dia${daysLeft !== 1 ? 's' : ''}</p>`
    : '';

  const contentHtml = `
    <p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 12px;">${safeName}, ${escapeHtml(copy.titulo(nome_marca).replace(nome_marca, '').replace(/!$/, ''))}<strong>${safeMarca}</strong>!</p>
    <p style="font-size:14px;color:#404040;line-height:1.6;margin:0 0 20px;">${escapeHtml(copy.corpo)}</p>
    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;">
      <tr>
        <td align="center" style="background:#faf5f0;border-radius:12px;padding:24px;">
          <p style="font-size:12px;color:#737373;margin:0 0 8px;text-transform:uppercase;letter-spacing:1px;">Seu cupom exclusivo</p>
          <p style="font-size:28px;font-weight:800;color:#1a1a1a;margin:0 0 8px;letter-spacing:2px;">${safeCodigo}</p>
          <p style="font-size:16px;font-weight:600;color:#e6a57e;margin:0 0 4px;">${safeDesconto}</p>
          <p style="font-size:12px;color:#737373;margin:0;">${safeCondicoes}</p>
          ${urgencyBadge}
        </td>
      </tr>
    </table>
    ${buildCtaButton(copy.cta, url, '#e6a57e')}
    <p style="font-size:12px;color:#737373;line-height:1.5;margin:16px 0 0;font-style:italic;">P.S.: ${escapeHtml(copy.ps)}</p>
  `;

  const subject = copy.subject(nome_marca, desconto_texto);

  const html = wrapEmailLayout({
    title: subject,
    preheader: copy.preheader(nome_marca, desconto_texto),
    categoryTag: 'Oferta Exclusiva',
    contentHtml,
    footerContext: 'buyer',
    isMarketing: true,
  });

  const text = `${nome_cliente}, ${copy.titulo(nome_marca)}\n\n${copy.corpo}\n\nSeu cupom: ${codigo_cupom}\n${desconto_texto}\n${condicoes_texto}\n\n${copy.cta}: ${url}\n\nP.S.: ${copy.ps}`;

  return { subject, html, text };
}
