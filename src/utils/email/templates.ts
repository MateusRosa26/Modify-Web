/**
 * Templates de Email - Sistema Próprio Modify
 * Templates HTML para diferentes tipos de email
 */

import { wrapEmailLayout } from './layout';

export interface EmailTemplate {
  subject: string;
  html: string;
  text: string;
}

export interface TemplateData {
  email: string;
  token?: string;
  fallbackCode?: string;
  code?: string;
  name?: string;
  [key: string]: any;
}

const APP_URL = import.meta.env.VITE_APP_URL || (import.meta.env.DEV ? 'http://localhost:5173' : 'https://www.modifybr.com');

/**
 * Template de verificação de email (usa layout base)
 */
export function verificationTemplate(data: TemplateData): EmailTemplate {
  const { token, fallbackCode } = data;
  const verifyUrl = `${APP_URL}/seller/verify-email?token=${token}`;
  const contentHtml = `
    <h2>Olá!</h2>
    <p>Obrigado por se cadastrar no Modify. Para ativar sua conta, verifique seu email clicando no botão abaixo:</p>
    <div style="text-align: center;">
      <a href="${verifyUrl}" class="button">Verificar Email</a>
    </div>
    <p>Ou use este código de verificação:</p>
    <div class="code">${fallbackCode}</div>
    <p>Este link e código expiram em 10 minutos.</p>
    <p>Se você não criou uma conta no Modify, ignore este email.</p>
  `;
  const html = wrapEmailLayout({
    title: 'Verificação de Email - Modify',
    headerTitle: 'Verificação de Email',
    headerSubtitle: 'Verificação de Email',
    contentHtml,
    accentColor: '#4F46E5',
  });
  return {
    subject: 'Verifique seu email - Modify',
    html,
    text: `
      Verificação de Email - Modify
      
      Olá!
      
      Obrigado por se cadastrar no Modify. Para ativar sua conta, acesse:
      ${verifyUrl}
      
      Ou use este código de verificação: ${fallbackCode}
      
      Este link e código expiram em 10 minutos.
      Se você não criou uma conta no Modify, ignore este email.
      
      © 2024 Modify. Todos os direitos reservados.
    `
  };
}

/**
 * Template de recuperação de senha (usa layout base)
 */
export function passwordResetTemplate(data: TemplateData): EmailTemplate {
  const { code } = data;
  const contentHtml = `
    <h2>Recuperação de Senha</h2>
    <p>Você solicitou a recuperação de senha para sua conta no Modify.</p>
    <p>Use este código para redefinir sua senha:</p>
    <div class="code">${code}</div>
    <p>Este código expira em 15 minutos.</p>
    <p>Se você não solicitou esta recuperação, ignore este email.</p>
  `;
  const html = wrapEmailLayout({
    title: 'Recuperação de Senha - Modify',
    headerTitle: 'Recuperação de Senha',
    headerSubtitle: 'Recuperação de Senha',
    contentHtml,
    accentColor: '#DC2626',
  });
  return {
    subject: 'Recuperação de Senha - Modify',
    html,
    text: `
      Recuperação de Senha - Modify
      
      Você solicitou a recuperação de senha para sua conta no Modify.
      
      Use este código para redefinir sua senha: ${code}
      
      Este código expira em 15 minutos.
      Se você não solicitou esta recuperação, ignore este email.
      
      © 2024 Modify. Todos os direitos reservados.
    `
  };
}

/**
 * Template de boas-vindas (usa layout base)
 */
export function welcomeTemplate(data: TemplateData): EmailTemplate {
  const { name } = data;
  const displayName = name || 'Usuário';
  const contentHtml = `
    <h2>Olá, ${displayName}!</h2>
    <p>Bem-vindo ao Modify! Sua conta foi criada com sucesso.</p>
    <p>Você pode começar a usar nossa plataforma agora mesmo:</p>
    <ul>
      <li>Explorar produtos</li>
      <li>Criar sua loja</li>
      <li>Conectar-se com outros usuários</li>
    </ul>
    <div style="text-align: center;">
      <a href="https://www.modifybr.com" class="button">Começar a Usar</a>
    </div>
    <p>Se você tiver alguma dúvida, nossa equipe está aqui para ajudar!</p>
  `;
  const html = wrapEmailLayout({
    title: 'Bem-vindo ao Modify',
    headerTitle: 'Bem-vindo!',
    headerSubtitle: 'Bem-vindo!',
    contentHtml,
  });
  return {
    subject: 'Bem-vindo ao Modify!',
    html,
    text: `
      Bem-vindo ao Modify!
      
      Olá, ${name || 'Usuário'}!
      
      Bem-vindo ao Modify! Sua conta foi criada com sucesso.
      
      Você pode começar a usar nossa plataforma agora mesmo:
      - Explorar produtos
      - Criar sua loja
      - Conectar-se com outros usuários
      
      Acesse: https://www.modifybr.com
      
      Se você tiver alguma dúvida, nossa equipe está aqui para ajudar!
      
      © 2024 Modify. Todos os direitos reservados.
    `
  };
}

/**
 * Mapa de templates
 */
import { supportTicketTemplate } from './templates/support-ticket';
import { sellerNewSaleTemplate } from './templates/seller-new-sale';
import { orderInvoiceTemplate } from './templates/order-invoice';
import { sellerWelcomeTemplate } from './templates/seller-welcome';
import { buyerOrderConfirmationTemplate } from './templates/buyer-order-confirmation';
import { buyerOrderShippedTemplate } from './templates/buyer-order-shipped';
import { buyerOrderDeliveredTemplate } from './templates/buyer-order-delivered';
import { sellerShippingLabelReminderTemplate } from './templates/seller-shipping-label-reminder';
import { sellerPostReminderTemplate } from './templates/seller-post-reminder';
import { sellerPostReminderUrgentTemplate } from './templates/seller-post-reminder-urgent';
import { sellerShipmentConfirmedTemplate } from './templates/seller-shipment-confirmed';
import { sellerOrderDeliveredTemplate } from './templates/seller-order-delivered';
import { sellerOrderCancellationTemplate } from './templates/seller-order-cancellation';
import { buyerOrderUpdateCancellationTemplate } from './templates/buyer-order-update-cancellation';
import { buyerReviewReminderTemplate } from './templates/buyer-review-reminder';
import { sellerActivationNudgeTemplate } from './templates/seller-activation-nudge';
import { sellerFirstProductTemplate } from './templates/seller-first-product';
import { sellerPaymentFailedTemplate } from './templates/seller-payment-failed';
import { sellerReengagementTemplate } from './templates/seller-reengagement';
import { sellerTicketResolvedTemplate } from './templates/seller-ticket-resolved';
import { buyerTicketResolvedTemplate } from './templates/buyer-ticket-resolved';
import { buyerReengagementTemplate } from './templates/buyer-reengagement';
import { buyerPixPendingTemplate } from './templates/buyer-pix-pending';
import { buyerPixExpiredTemplate } from './templates/buyer-pix-expired';

export const templates = {
  verification: verificationTemplate,
  password_reset: passwordResetTemplate,
  welcome: welcomeTemplate,
  support_ticket: supportTicketTemplate as (data: any) => EmailTemplate,
  seller_new_sale: sellerNewSaleTemplate as (data: any) => EmailTemplate,
  order_invoice: orderInvoiceTemplate as (data: any) => EmailTemplate,
  seller_welcome: sellerWelcomeTemplate as (data: any) => EmailTemplate,
  buyer_order_confirmation: buyerOrderConfirmationTemplate as (data: any) => EmailTemplate,
  buyer_order_shipped: buyerOrderShippedTemplate as (data: any) => EmailTemplate,
  buyer_order_delivered: buyerOrderDeliveredTemplate as (data: any) => EmailTemplate,
  seller_shipping_label_reminder: sellerShippingLabelReminderTemplate as (data: any) => EmailTemplate,
  seller_post_reminder: sellerPostReminderTemplate as (data: any) => EmailTemplate,
  seller_post_reminder_urgent: sellerPostReminderUrgentTemplate as (data: any) => EmailTemplate,
  seller_shipment_confirmed: sellerShipmentConfirmedTemplate as (data: any) => EmailTemplate,
  seller_order_delivered: sellerOrderDeliveredTemplate as (data: any) => EmailTemplate,
  seller_order_cancellation: sellerOrderCancellationTemplate as (data: any) => EmailTemplate,
  buyer_order_update_cancellation: buyerOrderUpdateCancellationTemplate as (data: any) => EmailTemplate,
  buyer_review_reminder: buyerReviewReminderTemplate as (data: any) => EmailTemplate,
  seller_activation_nudge: sellerActivationNudgeTemplate as (data: any) => EmailTemplate,
  seller_first_product: sellerFirstProductTemplate as (data: any) => EmailTemplate,
  seller_payment_failed: sellerPaymentFailedTemplate as (data: any) => EmailTemplate,
  seller_reengagement: sellerReengagementTemplate as (data: any) => EmailTemplate,
  seller_ticket_resolved: sellerTicketResolvedTemplate as (data: any) => EmailTemplate,
  buyer_ticket_resolved: buyerTicketResolvedTemplate as (data: any) => EmailTemplate,
  buyer_reengagement: buyerReengagementTemplate as (data: any) => EmailTemplate,
  buyer_pix_pending: buyerPixPendingTemplate as (data: any) => EmailTemplate,
  buyer_pix_expired: buyerPixExpiredTemplate as (data: any) => EmailTemplate,
};