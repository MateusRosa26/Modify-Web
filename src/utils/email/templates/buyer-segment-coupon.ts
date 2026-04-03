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

const MENSAGENS: Record<string, { titulo: (marca: string) => string; corpo: string }> = {
  reengajamento: {
    titulo: (marca) => `Sentimos sua falta na ${marca}!`,
    corpo: 'Faz um tempo que você não nos visita. Preparamos um desconto especial para você voltar:',
  },
  boas_vindas: {
    titulo: (marca) => `Obrigada por comprar na ${marca}!`,
    corpo: 'Para agradecer sua primeira compra, separamos um presente exclusivo:',
  },
  fidelidade: {
    titulo: (marca) => `Você é especial para a ${marca}!`,
    corpo: 'Como agradecimento pela sua fidelidade, aqui vai um mimo:',
  },
  geral: {
    titulo: (marca) => `A ${marca} tem uma oferta para você!`,
    corpo: 'Preparamos uma oferta especial:',
  },
};

export function buyerSegmentCouponTemplate(data: BuyerSegmentCouponData): EmailTemplate {
  const { nome_cliente, nome_marca, codigo_cupom, desconto_texto, condicoes_texto, mensagem_tipo, loja_url } = data;

  const msg = MENSAGENS[mensagem_tipo] || MENSAGENS.geral;
  const url = sanitizeUrl(loja_url);
  const safeName = escapeHtml(nome_cliente);
  const safeMarca = escapeHtml(nome_marca);
  const safeCodigo = escapeHtml(codigo_cupom);
  const safeDesconto = escapeHtml(desconto_texto);
  const safeCondicoes = escapeHtml(condicoes_texto);

  const contentHtml = `
    <p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 12px;">${safeName}, ${escapeHtml(msg.titulo(nome_marca).replace(nome_marca, '').replace(/!$/, ''))}<strong>${safeMarca}</strong>!</p>
    <p style="font-size:14px;color:#404040;line-height:1.6;margin:0 0 20px;">${escapeHtml(msg.corpo)}</p>
    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;">
      <tr>
        <td align="center" style="background:#faf5f0;border-radius:12px;padding:24px;">
          <p style="font-size:12px;color:#737373;margin:0 0 8px;text-transform:uppercase;letter-spacing:1px;">Seu cupom exclusivo</p>
          <p style="font-size:28px;font-weight:800;color:#1a1a1a;margin:0 0 8px;letter-spacing:2px;">${safeCodigo}</p>
          <p style="font-size:16px;font-weight:600;color:#e6a57e;margin:0 0 4px;">${safeDesconto}</p>
          <p style="font-size:12px;color:#737373;margin:0;">${safeCondicoes}</p>
        </td>
      </tr>
    </table>
    ${buildCtaButton('Usar meu cupom', url, '#e6a57e')}
  `;

  const subject = msg.titulo(nome_marca);

  const html = wrapEmailLayout({
    title: subject,
    preheader: `${safeDesconto} esperando por você na ${safeMarca}`,
    categoryTag: 'Oferta Exclusiva',
    contentHtml,
    footerContext: 'buyer',
    isMarketing: true,
  });

  const text = `${nome_cliente}, ${msg.titulo(nome_marca)}\n\n${msg.corpo}\n\nSeu cupom: ${codigo_cupom}\n${desconto_texto}\n${condicoes_texto}\n\nUsar cupom: ${url}`;

  return { subject, html, text };
}
